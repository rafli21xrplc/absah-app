'use client';

import { LIAISON_MESSAGE_MAX, LiaisonThread } from '@absah/contracts';
import { Avatar, Banner, Button, Chip, cx, Dialog, EmptyState, Field, LoadingState, Textarea } from '@absah/ui';
import { MessagesSquare, Send } from 'lucide-react';
import { useEffect, useRef, useState, type FormEvent } from 'react';
import { z } from 'zod';
import { api, ApiError, newIdempotencyKey } from '@/lib/api';
import { messageTime, SENDER_LABELS } from '@/lib/liaison';

/**
 * One student's buku penghubung (ORT-07), shared by the staff web and the parents' portal. Reading
 * marks the thread read; the sender may retract a message for 15 minutes. The admin reads only.
 */
export function LiaisonThreadView({ schoolId, studentId, timezone }: { schoolId: string; studentId: string; timezone: string }) {
  const [thread, setThread] = useState<LiaisonThread | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  const [retracting, setRetracting] = useState<string | null>(null);
  const [reloads, setReloads] = useState(0);
  const scroller = useRef<HTMLOListElement>(null);
  // One key per message until it went through; editing the text makes it another message.
  const key = useRef<string | null>(null);

  useEffect(() => {
    const load = () =>
      api(`/liaison/students/${studentId}`, LiaisonThread, { schoolId })
        .then((t) => {
          setThread(t);
          setError(null);
          if (t.messages.length > 0) void api(`/liaison/students/${studentId}/read`, z.null(), { method: 'POST', schoolId }).catch(() => undefined);
        })
        .catch((err: unknown) => setError(err instanceof ApiError ? err.message : 'Tidak bisa memuat pesan. Periksa internet.'));
    void load();
    // New replies show up while the page is open.
    const timer = setInterval(() => {
      if (document.visibilityState === 'visible') void load();
    }, 30_000);
    return () => clearInterval(timer);
  }, [schoolId, studentId, reloads]);

  // The newest message is at the bottom, like any chat.
  const count = thread?.messages.length ?? 0;
  useEffect(() => {
    const el = scroller.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [count]);

  async function send(e: FormEvent) {
    e.preventDefault();
    if (!text.trim()) return;
    key.current ??= newIdempotencyKey();
    setBusy(true);
    setError(null);
    try {
      setThread(await api(`/liaison/students/${studentId}/messages`, LiaisonThread, { method: 'POST', schoolId, idempotencyKey: key.current, body: { body: text } }));
      key.current = null;
      setText('');
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Pesan belum terkirim. Periksa sinyal, lalu kirim lagi.');
    } finally {
      setBusy(false);
    }
  }

  async function retract(messageId: string) {
    setBusy(true);
    try {
      setThread(await api(`/liaison/messages/${messageId}/retract`, LiaisonThread, { method: 'POST', schoolId, idempotencyKey: newIdempotencyKey() }));
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Pesan belum ditarik.');
      setReloads((n) => n + 1);
    } finally {
      setBusy(false);
      setRetracting(null);
    }
  }

  if (!thread) return error ? <Banner kind="error">{error}</Banner> : <LoadingState variant="detail" label="Memuat pesan" />;
  return (
    <section aria-label={`Buku penghubung ${thread.student.name}`} className="card-surface flex min-w-0 flex-col overflow-hidden rounded-kartu">
      <header className="flex items-center gap-3 border-b border-hairline px-4 py-3">
        <Avatar name={thread.student.name} seed={thread.student.id} size={40} />
        <span className="flex min-w-0 flex-1 flex-col">
          <span className="font-semibold">{thread.student.name}</span>
          <span className="text-small text-tinta-muted">Pesan baru muncul sendiri tiap 30 detik.</span>
        </span>
        {thread.student.className && (
          <Chip square tone="papan">
            {thread.student.className}
          </Chip>
        )}
      </header>
      {thread.messages.length === 0 ? (
        <div className="px-4 py-6">
          <EmptyState bare headingLevel="p" kind="empty" icon={MessagesSquare} title="Belum ada pesan.">
            {thread.canPost ? 'Tulis pesan pertama di bawah.' : undefined}
          </EmptyState>
        </div>
      ) : (
        <ol ref={scroller} aria-label="Pesan" className="m-0 flex max-h-[60dvh] list-none flex-col gap-3 overflow-y-auto bg-ubin p-4">
          {thread.messages.map((m) => (
            <li key={m.id} className={cx('flex max-w-[85%] flex-col gap-1', m.mine ? 'items-end self-end' : 'items-start self-start')}>
              <span className="px-1 text-small text-tinta-muted">
                {m.mine ? 'Anda' : `${m.sender.name} (${SENDER_LABELS[m.senderRole]})`} · {messageTime(timezone, m.createdAt)}
              </span>
              <span
                className={cx(
                  'rounded-kartu px-4 py-2.5 text-isi break-words whitespace-pre-wrap',
                  m.body === null ? 'border border-dashed border-garis-kuat text-tinta-muted italic' : m.mine ? 'bg-papan-soft text-tinta' : 'bg-kapur-raised text-tinta',
                )}
              >
                {m.body === null ? 'Pesan ditarik' : m.body}
              </span>
              {m.body !== null && m.retractedAt && <span className="px-1 text-small text-tinta-muted">Ditarik pengirim</span>}
              {m.canRetract && (
                <Button variant="secondary" size="36" className="lg:min-h-8" onClick={() => setRetracting(m.id)}>
                  Tarik pesan
                </Button>
              )}
            </li>
          ))}
        </ol>
      )}
      {error && (
        <div className="px-4 pt-3">
          <Banner kind="error">{error}</Banner>
        </div>
      )}
      {thread.canPost ? (
        <form className="flex flex-col gap-2 border-t border-hairline p-4" onSubmit={(e) => void send(e)}>
          <Field label="Tulis pesan" hint={`${text.length}/${LIAISON_MESSAGE_MAX} karakter`}>
            <Textarea
              value={text}
              rows={3}
              maxLength={LIAISON_MESSAGE_MAX}
              onChange={(e) => {
                key.current = null;
                setText(e.target.value);
              }}
            />
          </Field>
          <Button type="submit" loading={busy && !retracting} disabled={busy || !text.trim()} className="self-end">
            <Send aria-hidden strokeWidth={1.75} className="size-4" /> Kirim
          </Button>
        </form>
      ) : (
        <p className="m-0 border-t border-hairline px-4 py-3 text-small text-tinta-muted">Admin hanya dapat membaca buku penghubung.</p>
      )}
      <Dialog
        open={retracting !== null}
        onOpenChange={(open) => !open && !busy && setRetracting(null)}
        alert
        title="Tarik pesan ini?"
        description="Penerima tidak bisa membacanya lagi. Pesan hanya bisa ditarik dalam 15 menit setelah dikirim."
        actions={
          <Button loading={busy} onClick={() => retracting && void retract(retracting)}>
            Ya, tarik
          </Button>
        }
      />
    </section>
  );
}
