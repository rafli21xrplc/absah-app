import { presetCapabilities } from '@absah/capabilities';
import type { Role } from '@absah/contracts';
import { describe, expect, it } from 'vitest';
import { GUIDED_MENU_KEYS, portalGuide, staffGuide } from './guide';
import { menuContext, STAFF_MENU, visibleMenu } from './nav-menu';

const ctx = (roles: Role[]) => menuContext(roles, presetCapabilities('smk', false));
const tasks = (roles: Role[]) => staffGuide(ctx(roles)).find((s) => s.key === 'tugas')?.topics ?? [];

describe('panduan pemakaian', () => {
  it('has a topic for every menu entry, and no topic for a menu that does not exist', () => {
    const keys = STAFF_MENU.flatMap((g) => g.items.map((i) => i.key)).filter((k) => k !== 'panduan');
    expect(keys.filter((k) => !GUIDED_MENU_KEYS.has(k))).toEqual([]);
    expect([...GUIDED_MENU_KEYS].filter((k) => !keys.includes(k))).toEqual([]);
  });

  it('only explains pages this person can open', () => {
    for (const role of ['admin', 'guru', 'bendahara'] as const) {
      const allowed = visibleMenu(ctx([role])).flatMap((g) => g.items.map((i) => i.href));
      for (const topic of tasks([role])) expect(allowed).toContain(topic.href);
    }
    expect(tasks(['guru']).map((t) => t.key)).not.toContain('setup');
    expect(tasks(['admin']).map((t) => t.key)).toContain('setup');
  });

  it('explains TPPK only to those whose menu has it', () => {
    const caps = { ...presetCapabilities('smk', false), 'student.tppk': true } as ReturnType<typeof presetCapabilities>;
    const keys = (roles: Role[], tppkMember: boolean) =>
      staffGuide(menuContext(roles, caps, { tppkMember }))
        .flatMap((s) => s.topics.map((t) => t.key))
        .filter((k) => k.startsWith('tppk'));
    expect(keys(['guru'], true)).toEqual(['tppk']);
    expect(keys(['admin'], false)).toEqual(['tppk-tim']);
    expect(keys(['admin'], true)).toEqual(['tppk', 'tppk-tim']);
    expect(keys(['guru'], false)).toEqual([]);
    expect(keys(['kepsek'], false)).toEqual([]);
  });

  it('tells the admin one recipient is enough and two are better, whatever the pinned contracts say', () => {
    const caps = { ...presetCapabilities('smk', false), 'student.tppk': true } as ReturnType<typeof presetCapabilities>;
    const topic = staffGuide(menuContext(['admin'], caps, { tppkMember: false }))
      .flatMap((s) => s.topics)
      .find((t) => t.key === 'tppk-tim');
    expect(JSON.stringify(topic)).toContain('paling sedikit 1 orang, sebaiknya 2');
  });

  it('gives each topic its own key (React list keys) and at least one step', () => {
    const all = tasks(['admin']);
    expect(new Set(all.map((t) => t.key)).size).toBe(all.length);
    for (const topic of all) expect(topic.steps.length).toBeGreaterThan(0);
  });

  it('keeps parent-only tasks away from students, and features the school did not switch on', () => {
    const keys = (parent: boolean, on: boolean) => portalGuide({ parent, on: () => on }).flatMap((s) => s.topics.map((t) => t.key));
    expect(keys(true, true)).toContain('penjemput');
    expect(keys(false, true)).not.toContain('penjemput');
    expect(keys(false, true)).toContain('pkl');
    expect(keys(true, false)).not.toContain('penjemput');
  });
});
