import type { ShiftSaveCheck } from '@rota-ready/shared';

export function wasChangedSinceSeen(shift: { version: number }, { version, saveOverChanges }: ShiftSaveCheck) {
  if (saveOverChanges || version === undefined) {
    return false;
  }
  return shift.version !== version;
}
