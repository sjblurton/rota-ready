import type { Shift } from '@rota-ready/shared';

export function seenShiftsBody(seen: Shift[]) {
  return { seenShifts: seen.map(({ id, version }) => ({ id, version })) };
}
