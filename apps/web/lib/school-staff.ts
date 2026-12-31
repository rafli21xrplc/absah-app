import { STAFF_ROLES, type Role } from '@absah/contracts';

/** STAFF_ROLES without the industry supervisors: they are not school staff. */
const SCHOOL_STAFF: readonly Role[] = STAFF_ROLES.filter((r) => r !== 'pembimbing_industri');

/** People to pick from: active members holding one of `roles`, once each (a person may hold several), by name. */
export function staffCandidates(
  members: { userId: string; name: string; role: Role; status: string }[],
  roles: readonly Role[] = SCHOOL_STAFF,
): { userId: string; name: string }[] {
  const seen = new Map<string, string>();
  for (const m of members) if (m.status === 'active' && roles.includes(m.role) && !seen.has(m.userId)) seen.set(m.userId, m.name);
  return [...seen].map(([userId, name]) => ({ userId, name })).sort((a, b) => a.name.localeCompare(b.name, 'id'));
}
