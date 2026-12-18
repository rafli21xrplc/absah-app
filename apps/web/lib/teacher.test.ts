import { TEACHER_LEAVE_KINDS } from '@absah/contracts';
import { describe, expect, it } from 'vitest';
import { candidateFacts, orderSubstitutions, substitutionCounts, leaveSpanDays, leaveTiming, splitMyLeaves, waitingFirst, candidateNotes, checkInSummary, clockLabel, dayLabel, leaveDays, leaveText, rateShare, teacherDays, mayCancelTeacherLeave, monthLabel, rateLabel, shiftMonth, sessionTimeLabel, startLabel, TEACHER_CHECKIN, TEACHER_DAY_LABELS, TEACHER_LEAVE_DECIDING, TEACHER_LEAVE_KIND_LABELS, teacherLeaveProblem, workedLabel } from './teacher';

describe('teacher labels', () => {
  it('name every izin kind the API knows, and every day status of the report', () => {
    expect(Object.keys(TEACHER_LEAVE_KIND_LABELS).sort()).toEqual([...TEACHER_LEAVE_KINDS].sort());
    expect(Object.keys(TEACHER_DAY_LABELS).sort()).toEqual(['dinas', 'izin', 'late', 'none', 'present', 'sakit']);
  });

  it('keep the roles of the API: who checks in and who decides', () => {
    expect(TEACHER_CHECKIN).toContain('guru');
    expect(TEACHER_CHECKIN).not.toContain('kepsek');
    expect(TEACHER_LEAVE_DECIDING).toEqual(['wakasek', 'kepsek', 'admin']);
  });
});

describe('clockLabel and startLabel', () => {
  it('writes the school wall clock, not UTC', () => {
    expect(clockLabel('2026-11-23T00:05:00Z', 'Asia/Jakarta')).toBe('07.05');
    expect(clockLabel('2026-11-23T00:05:00Z', 'Asia/Jayapura')).toBe('09.05');
    expect(clockLabel('2026-11-22T23:50:00Z', 'Asia/Jakarta')).toBe('06.50');
    expect(clockLabel('2026-11-23T16:30:00Z', 'Asia/Jakarta')).toBe('23.30');
  });

  it('writes the school start with a dot', () => {
    expect(startLabel('07:00')).toBe('07.00');
    expect(startLabel('07:30:00')).toBe('07.30');
  });
});

describe('checkInSummary', () => {
  it('says on time, late and the check-out', () => {
    const base = { checkedInAt: '2026-11-23T00:05:00Z', checkedOutAt: null, late: false };
    expect(checkInSummary(base, '07:00', 'Asia/Jakarta')).toBe('Masuk pukul 07.05, tepat waktu');
    expect(checkInSummary({ ...base, late: true }, '07:00', 'Asia/Jakarta')).toBe('Masuk pukul 07.05, terlambat (sekolah mulai 07.00)');
    expect(checkInSummary({ ...base, checkedOutAt: '2026-11-23T08:00:00Z' }, '07:00', 'Asia/Jakarta')).toBe('Masuk pukul 07.05, tepat waktu · Pulang pukul 15.00');
  });
});

describe('mayCancelTeacherLeave', () => {
  it.each([
    { status: 'pending', endsOn: '2026-11-30', ok: true },
    { status: 'approved', endsOn: '2026-11-23', ok: true },
    { status: 'approved', endsOn: '2026-11-22', ok: false },
    { status: 'rejected', endsOn: '2026-11-30', ok: false },
    { status: 'cancelled', endsOn: '2026-11-30', ok: false },
  ] as const)('$status ending $endsOn: $ok', ({ status, endsOn, ok }) => expect(mayCancelTeacherLeave({ status, endsOn }, '2026-11-23')).toBe(ok));
});

describe('teacherLeaveProblem', () => {
  it('lets a good form through and names what is wrong otherwise', () => {
    expect(teacherLeaveProblem({ startsOn: '2026-11-24', endsOn: '2026-11-25', reason: 'Demam' })).toBeNull();
    expect(teacherLeaveProblem({ startsOn: '', endsOn: '2026-11-25', reason: 'x' })).toBe('Isi tanggal mulai dan selesai.');
    expect(teacherLeaveProblem({ startsOn: '2026-11-26', endsOn: '2026-11-25', reason: 'x' })).toBe('Tanggal selesai sebelum tanggal mulai.');
    expect(teacherLeaveProblem({ startsOn: '2026-11-24', endsOn: '2026-11-24', reason: '   ' })).toBe('Tulis alasannya.');
  });
});

describe('sessionTimeLabel', () => {
  it('names the lesson and its time, or a daily session', () => {
    expect(sessionTimeLabel({ number: 2, startsAt: '07:40', endsAt: '08:20' })).toBe('Jam ke-2 (07.40–08.20)');
    expect(sessionTimeLabel(null)).toBe('Sesi harian');
  });
});

describe('candidateNotes', () => {
  it('says who is already at school, the subject and the load', () => {
    expect(candidateNotes({ checkedIn: true, sameSubject: true, substitutionsThisMonth: 2 })).toBe('Sudah absen · Mapel sama · 2× mengganti bulan ini');
    expect(candidateNotes({ checkedIn: false, sameSubject: false, substitutionsThisMonth: 0 })).toBe('Belum absen · Belum mengganti bulan ini');
  });
});

describe('month helpers', () => {
  it('writes the month in Indonesian and steps over year ends', () => {
    expect(monthLabel('2026-11')).toBe('November 2026');
    expect(monthLabel('2027-01')).toBe('Januari 2027');
    expect(shiftMonth('2026-11', 1)).toBe('2026-12');
    expect(shiftMonth('2026-12', 1)).toBe('2027-01');
    expect(shiftMonth('2027-01', -1)).toBe('2026-12');
    expect(shiftMonth('2026-03', -1)).toBe('2026-02');
  });
});

describe('rateLabel and leaveDays', () => {
  it('uses the decimal comma and a dash without school days', () => {
    expect(rateLabel(62.5)).toBe('62,5%');
    expect(rateLabel(100)).toBe('100%');
    expect(rateLabel(0)).toBe('0%');
    expect(rateLabel(null)).toBe('–');
    expect(leaveDays({ sakit: 1, izin: 2, dinas: 3 })).toBe(6);
  });
});

describe('report helpers', () => {
  it('names only the kinds of izin that happened', () => {
    expect(leaveText({ sakit: 1, izin: 0, dinas: 2 })).toBe('Sakit 1 · Dinas 2');
    expect(leaveText({ sakit: 0, izin: 0, dinas: 0 })).toBe('–');
  });

  it('counts teacher-days and turns the percent into a share', () => {
    expect(teacherDays({ schoolDays: 5, items: [1, 2, 3] })).toBe(15);
    expect(teacherDays({ schoolDays: 0, items: [1] })).toBe(0);
    expect(rateShare(62.5)).toBe(0.625);
    expect(rateShare(null)).toBeNull();
  });

  it('writes a school date with its year', () => {
    expect(dayLabel('2026-12-06')).toBe('6 Des 2026');
  });
});

describe('leaveSpanDays', () => {
  it('counts both ends, across a month', () => {
    expect(leaveSpanDays('2026-12-06', '2026-12-06')).toBe(1);
    expect(leaveSpanDays('2026-12-06', '2026-12-08')).toBe(3);
    expect(leaveSpanDays('2026-11-30', '2026-12-02')).toBe(3);
  });
});

describe('leaveTiming', () => {
  it('says when an izin happens, and nothing once over', () => {
    expect(leaveTiming({ startsOn: '2026-12-06', endsOn: '2026-12-06' }, '2026-12-06')).toBe('Hari ini');
    expect(leaveTiming({ startsOn: '2026-12-05', endsOn: '2026-12-07' }, '2026-12-06')).toBe('Sedang berlangsung');
    expect(leaveTiming({ startsOn: '2026-12-07', endsOn: '2026-12-07' }, '2026-12-06')).toBe('Besok');
    expect(leaveTiming({ startsOn: '2026-12-09', endsOn: '2026-12-10' }, '2026-12-06')).toBe('3 hari lagi');
    expect(leaveTiming({ startsOn: '2026-12-01', endsOn: '2026-12-02' }, '2026-12-06')).toBeNull();
  });
});

describe('waitingFirst', () => {
  it('puts the earliest start first, the earlier request on a tie', () => {
    const list = [
      { n: 'c', startsOn: '2026-12-08', createdAt: '2026-12-01T00:00:00Z' },
      { n: 'b', startsOn: '2026-12-07', createdAt: '2026-12-03T00:00:00Z' },
      { n: 'a', startsOn: '2026-12-07', createdAt: '2026-12-02T00:00:00Z' },
    ];
    expect(waitingFirst(list).map((l) => l.n)).toEqual(['a', 'b', 'c']);
  });
});

describe('splitMyLeaves', () => {
  it('keeps pending and unfinished approved izin active, soonest first; the rest is history, newest first', () => {
    const l = (n: string, status: 'pending' | 'approved' | 'rejected' | 'cancelled', startsOn: string, endsOn: string) => ({ n, status, startsOn, endsOn });
    const { active, history } = splitMyLeaves(
      [l('old', 'approved', '2026-11-01', '2026-11-02'), l('later', 'pending', '2026-12-10', '2026-12-10'), l('now', 'approved', '2026-12-05', '2026-12-07'), l('no', 'rejected', '2026-12-09', '2026-12-09'), l('older', 'cancelled', '2026-10-01', '2026-10-01')],
      '2026-12-06',
    );
    expect(active.map((x) => x.n)).toEqual(['now', 'later']);
    expect(history.map((x) => x.n)).toEqual(['no', 'old', 'older']);
  });
});

describe('orderSubstitutions and substitutionCounts', () => {
  const row = (id: string, period: number | null, owner: string, status: 'needed' | 'assigned') => ({ status, session: { id, period: period === null ? null : { number: period }, owner: { name: owner } } });
  const list = [row('c', 3, 'VII A', 'needed'), row('b', 1, 'VIII B', 'assigned'), row('a', 1, 'VII A', 'needed'), row('d', null, 'IX C', 'needed')];
  it('sorts by lesson, daily first, then by rombel', () => {
    expect(orderSubstitutions(list).map((r) => r.session.id)).toEqual(['d', 'a', 'b', 'c']);
  });
  it('counts all, uncovered and covered', () => {
    expect(substitutionCounts(list)).toEqual({ semua: 4, belum: 3, sudah: 1 });
    expect(substitutionCounts([])).toEqual({ semua: 0, belum: 0, sudah: 0 });
  });
});

describe('candidateFacts', () => {
  it('says the same things as candidateNotes', () => {
    const c = { checkedIn: true, sameSubject: true, substitutionsThisMonth: 2 };
    expect(candidateFacts(c).map((f) => f.label).join(' · ')).toBe(candidateNotes(c));
    const d = { checkedIn: false, sameSubject: false, substitutionsThisMonth: 0 };
    expect(candidateFacts(d).map((f) => f.label).join(' · ')).toBe(candidateNotes(d));
  });
});

describe('workedLabel', () => {
  it('reads the time at school', () => {
    expect(workedLabel('2026-12-07T00:05:00Z', '2026-12-07T00:05:30Z')).toBe('kurang dari 1 menit');
    expect(workedLabel('2026-12-07T00:05:00Z', '2026-12-07T00:50:00Z')).toBe('45 menit');
    expect(workedLabel('2026-12-07T00:05:00Z', '2026-12-07T07:25:00Z')).toBe('7 jam 20 menit');
    expect(workedLabel('2026-12-07T00:00:00Z', '2026-12-07T08:00:00Z')).toBe('8 jam');
  });
});
