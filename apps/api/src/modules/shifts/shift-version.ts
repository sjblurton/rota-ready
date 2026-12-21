import type { ShiftSaveCheck } from '@rota-ready/shared';

export function wasChangedSinceSeen(shift: { version: number }, { version }: ShiftSaveCheck) {
  if (version === undefined) {
    return false;
  }
  return shift.version !== version;
}
