import type { SyncSessionResult } from '@absah/contracts';
import { describe, expect, it } from 'vitest';
import { ApiError } from './api';
import { afterNoAnswer, backoffMs, forRetry, isDue, isTransient, memoryStore, queuedId, savedLabel, type QueuedSession } from './offline-queue';
import { describeResult, syncPending } from './sync-sessions';

const USER = '0196a000-0000-7000-8000-000000000001';
const T0 = new Date('2026-11-23T01:00:00.000Z');
const item = (n: number, over: Partial<QueuedSession> = {}): QueuedSession => ({
  id: queuedId(USER, `s${n}`),
  userId: USER,
  schoolId: 'sch',
  sessionId: `s${n}`,
  title: `Sesi ${n}`,
  exceptions: [{ enrollmentId: 'e1', status: 'A' }],
  capturedAt: `2026-11-23T00:0${n}:00.000Z`,
  idempotencyKey: `key-${n}`,
  ...over,
});
const result = (outcome: SyncSessionResult['outcome'], corrections = 0): SyncSessionResult => ({ outcome, session: null, corrections: Array.from({ length: corrections }, () => ({}) as never), skipped: 0 });
const apiError = (status: number, message = 'x') => new ApiError(status, { code: 'INTERNAL', message, requestId: '' });

describe('syncPending (PRS-08)', () => {
  it('sends oldest first and removes each session only after the API answered', async () => {
    const store = memoryStore();
    await store.enqueue(item(2));
    await store.enqueue(item(1));
    const order: string[] = [];
    const out = await syncPending(store, USER, (i) => {
      order.push(i.sessionId);
      return Promise.resolve(result(i.sessionId === 's1' ? 'submitted' : 'correction_requested', 2));
    });
    expect(order).toEqual(['s1', 's2']);
    expect(out.map((o) => o.kind)).toEqual(['submitted', 'correction_requested']);
    expect(out[1]?.text).toContain('2 perubahan diajukan sebagai koreksi');
    expect(await store.queue(USER)).toEqual([]);
  });

  it('stops at the first missing signal and keeps the rest, with the same key for the next try', async () => {
    const store = memoryStore();
    await store.enqueue(item(1));
    await store.enqueue(item(2));
    const keys: string[] = [];
    let calls = 0;
    const flaky = (i: QueuedSession) => {
      keys.push(i.idempotencyKey);
      calls += 1;
      return calls === 1 ? Promise.reject(new TypeError('Failed to fetch')) : Promise.resolve(result('submitted'));
    };
    expect(await syncPending(store, USER, flaky)).toEqual([]);
    expect((await store.queue(USER)).length).toBe(2);
    expect((await syncPending(store, USER, flaky, { force: true })).length).toBe(2);
    expect(keys).toEqual(['key-1', 'key-1', 'key-2']);
  });

  it('keeps a session the API refuses, with the reason in plain words; keeps one that hit a gateway error', async () => {
    const store = memoryStore();
    await store.enqueue(item(1, { title: 'X-2' }));
    await store.enqueue(item(2));
    const out = await syncPending(store, USER, (i) => Promise.reject(i.sessionId === 's1' ? apiError(409, 'Batas ubah sudah lewat.') : apiError(503)));
    expect(out).toHaveLength(1);
    expect(out[0]).toMatchObject({ kind: 'rejected', sessionId: 's1' });
    expect(out[0]?.text).toBe('Presensi X-2 belum terkirim. Batas ubah sudah lewat. Hubungi wali kelas.');
    const left = await store.queue(USER);
    expect(left.map((i) => i.sessionId)).toEqual(['s1', 's2']);
    expect(left[0]?.rejected?.message).toBe(out[0]?.text);
    expect(left[1]?.attempts).toBe(1);
  });

  it.each([
    [403, 'Sesi ini diisi oleh guru pengampu atau wali kelas.'],
    [404, 'Sesi tidak ditemukan.'],
  ])('%i: keeps the session and does not claim the presensi was never recorded (ADR 0006)', async (status, message) => {
    const store = memoryStore();
    await store.enqueue(item(1, { title: 'X-2' }));
    const out = await syncPending(store, USER, () => Promise.reject(apiError(status, message)));
    const text = 'Presensi X-2 tidak bisa dikirim dari akun ini, misalnya karena guru sesi ini sudah berubah. Periksa ke wali kelas apakah sudah tercatat.';
    expect(out[0]?.text).toBe(text);
    expect((await store.queue(USER))[0]?.rejected?.message).toBe(text);
  });

  it('does not send a refused session again by itself, but "Coba lagi" does, with the same key', async () => {
    const store = memoryStore();
    await store.enqueue(item(1, { title: 'X-2' }));
    await syncPending(store, USER, () => Promise.reject(apiError(409, 'Batas ubah sudah lewat.')));
    const sent: string[] = [];
    const ok = (i: QueuedSession) => {
      sent.push(i.idempotencyKey);
      return Promise.resolve(result('submitted'));
    };
    expect(await syncPending(store, USER, ok, { force: true })).toEqual([]);
    expect(sent).toEqual([]);
    const out = await syncPending(store, USER, ok, { retry: true });
    expect(out.map((o) => o.kind)).toEqual(['submitted']);
    expect(sent).toEqual(['key-1']);
    expect(await store.queue(USER)).toEqual([]);
  });

  it('a refusal does not block the next session', async () => {
    const store = memoryStore();
    await store.enqueue(item(1));
    await store.enqueue(item(2));
    const out = await syncPending(store, USER, (i) => (i.sessionId === 's1' ? Promise.reject(apiError(404, 'Sesi tidak ditemukan.')) : Promise.resolve(result('submitted'))));
    expect(out.map((o) => o.kind)).toEqual(['rejected', 'submitted']);
  });

  it('keeps everything when signed out (401) and never sends another user’s sessions', async () => {
    const store = memoryStore();
    await store.enqueue(item(1));
    await store.enqueue(item(2, { id: queuedId('someone-else', 's2'), userId: 'someone-else' }));
    const sent: string[] = [];
    await syncPending(store, USER, (i) => {
      sent.push(i.id);
      return Promise.reject(apiError(401));
    });
    expect(sent).toEqual([queuedId(USER, 's1')]);
    expect((await store.queue(USER)).length).toBe(1);
    expect((await store.queue('someone-else')).length).toBe(1);
  });

  it('a session filled again replaces the earlier entry', async () => {
    const store = memoryStore();
    await store.enqueue(item(1));
    await store.enqueue(item(1, { exceptions: [], idempotencyKey: 'key-new' }));
    const queued = await store.queue(USER);
    expect(queued).toHaveLength(1);
    expect(queued[0]?.idempotencyKey).toBe('key-new');
  });
});

describe('waiting between tries (U5)', () => {
  const later = (ms: number) => new Date(T0.getTime() + ms);

  it('the wait grows 15 s, 30 s, 1 min, 2 min and stops at 5 min', () => {
    expect([1, 2, 3, 4, 5, 6, 12].map(backoffMs)).toEqual([15_000, 30_000, 60_000, 120_000, 240_000, 300_000, 300_000]);
  });

  it('a send without an answer counts the try and is not due again until its wait is over', async () => {
    const store = memoryStore();
    await store.enqueue(item(1));
    const down = () => Promise.reject(new TypeError('Failed to fetch'));
    await syncPending(store, USER, down, { now: T0 });
    const [first] = await store.queue(USER);
    expect(first?.attempts).toBe(1);
    expect(first?.nextAttemptAt).toBe(later(15_000).toISOString());
    let calls = 0;
    const count = () => {
      calls += 1;
      return down();
    };
    await syncPending(store, USER, count, { now: later(14_000) });
    expect(calls).toBe(0);
    await syncPending(store, USER, count, { now: later(15_000) });
    expect(calls).toBe(1);
    expect((await store.queue(USER))[0]?.attempts).toBe(2);
  });

  it('"Kirim sekarang" (force) does not wait', async () => {
    const store = memoryStore();
    await store.enqueue(item(1));
    let calls = 0;
    const down = () => {
      calls += 1;
      return Promise.reject(new TypeError('Failed to fetch'));
    };
    await syncPending(store, USER, down, { now: T0 });
    await syncPending(store, USER, down, { now: later(1_000), force: true });
    expect(calls).toBe(2);
  });

  it('three tries without an answer, then one send: the same key every time and the item gone only at the end', async () => {
    const store = memoryStore();
    await store.enqueue(item(1));
    const keys: string[] = [];
    let calls = 0;
    const flaky = (i: QueuedSession) => {
      keys.push(i.idempotencyKey);
      calls += 1;
      return calls <= 3 ? Promise.reject(new TypeError('Failed to fetch')) : Promise.resolve(result('submitted'));
    };
    for (let n = 0; n < 3; n += 1) {
      await syncPending(store, USER, flaky, { force: true });
      expect((await store.queue(USER))[0]?.attempts).toBe(n + 1);
    }
    const out = await syncPending(store, USER, flaky, { force: true });
    expect(out.map((o) => o.kind)).toEqual(['submitted']);
    expect(keys).toEqual(['key-1', 'key-1', 'key-1', 'key-1']);
    expect(await store.queue(USER)).toEqual([]);
  });

  it('isDue / forRetry', () => {
    expect(isDue(item(1), T0)).toBe(true);
    expect(isDue(afterNoAnswer(item(1), T0), T0)).toBe(false);
    expect(isDue(item(1, { rejected: { message: 'x', at: T0.toISOString() } }), later(1e9))).toBe(false);
    const again = forRetry(afterNoAnswer(item(1, { rejected: { message: 'x', at: T0.toISOString() } }), T0));
    expect(again.rejected).toBeUndefined();
    expect(again.nextAttemptAt).toBeUndefined();
    expect(again.idempotencyKey).toBe('key-1');
  });
});

describe('409 IDEMPOTENCY_IN_PROGRESS: the server is still working on an earlier send (SEC-01 T3)', () => {
  const running = () => new ApiError(409, { code: 'IDEMPOTENCY_IN_PROGRESS', message: 'x', requestId: '' });
  const later = (n: number) => new Date(T0.getTime() + n);

  it('keeps it waiting with the same key and the growing wait, then sends it once the server answers', async () => {
    const store = memoryStore();
    await store.enqueue(item(1));
    const keys: string[] = [];
    let calls = 0;
    const send = (i: QueuedSession) => {
      keys.push(i.idempotencyKey);
      return ++calls <= 3 ? Promise.reject(running()) : Promise.resolve(result('submitted'));
    };
    for (const at of [0, 15_000, 45_000]) {
      expect(await syncPending(store, USER, send, { now: later(at) })).toEqual([]);
      expect((await store.queue(USER))[0]?.rejected).toBeUndefined();
    }
    expect((await syncPending(store, USER, send, { now: later(105_000) })).map((o) => o.kind)).toEqual(['submitted']);
    expect(keys).toEqual(['key-1', 'key-1', 'key-1', 'key-1']);
    expect(await store.queue(USER)).toEqual([]);
  });

  it('never ending: stays on the phone, is not asked again before it is due, "Kirim sekarang" still tries, the others still go out', async () => {
    const store = memoryStore();
    await store.enqueue(item(1));
    await store.enqueue(item(2));
    const asked: string[] = [];
    const send = (i: QueuedSession) => {
      asked.push(i.sessionId);
      return i.sessionId === 's1' ? Promise.reject(running()) : Promise.resolve(result('submitted'));
    };
    await syncPending(store, USER, send, { now: T0 });
    await syncPending(store, USER, send, { now: later(5_000) });
    expect(asked).toEqual(['s1', 's2']);
    await syncPending(store, USER, send, { now: later(5_000), force: true });
    expect(asked).toEqual(['s1', 's2', 's1']);
    for (let at = 1; at <= 20; at++) await syncPending(store, USER, send, { now: later(at * 15_000) });
    // 20 ticks of 15 s (5 minutes): the wait grows, so only a few of them reach the server.
    expect(asked.length).toBeLessThanOrEqual(7);
    const [left] = await store.queue(USER);
    expect(left?.sessionId).toBe('s1');
    expect(left?.rejected).toBeUndefined();
  });

  it('another 409 is still a refusal', async () => {
    const store = memoryStore();
    await store.enqueue(item(1));
    const out = await syncPending(store, USER, () => Promise.reject(new ApiError(409, { code: 'CONFLICT', message: 'Sesi sudah dikunci.', requestId: '' })));
    expect(out.map((o) => o.kind)).toEqual(['rejected']);
    expect((await store.queue(USER))[0]?.rejected).toBeDefined();
  });
});

describe('helpers', () => {
  it('tells transient failures from answers', () => {
    expect(isTransient(new TypeError('Failed to fetch'))).toBe(true);
    for (const s of [408, 429, 502, 503, 504]) expect(isTransient(apiError(s))).toBe(true);
    for (const s of [400, 401, 403, 404, 409, 422, 500]) expect(isTransient(apiError(s))).toBe(false);
    expect(isTransient(new Error('boom'))).toBe(false);
  });

  it('describes the three answers', () => {
    expect(describeResult('VII A', result('unchanged')).kind).toBe('unchanged');
    expect(describeResult('VII A', result('submitted')).text).toBe('VII A: presensi terkirim.');
  });

  it('prints the saved time on the school clock', () => {
    expect(savedLabel('2026-11-23T00:41:00.000Z', 'Asia/Jakarta')).toBe('07.41');
    expect(savedLabel('2026-11-23T00:41:00.000Z', 'Asia/Jayapura')).toBe('09.41');
  });

  it('memory store keeps copies until they are cleared', async () => {
    const store = memoryStore();
    await store.keep('k', { a: 1 }, '2026-11-23T00:00:00.000Z');
    expect(await store.cached('k')).toEqual({ value: { a: 1 }, savedAt: '2026-11-23T00:00:00.000Z' });
    await store.clearCached();
    expect(await store.cached('k')).toBeNull();
  });
});
