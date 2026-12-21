import type { ShiftSaveCheck } from '@rota-ready/shared';

export function versionToHold({ version, saveOverChanges }: ShiftSaveCheck) {
  if (saveOverChanges) {
    return undefined;
  }
  return version;
}

export function wasChangedSinceSeen(shift: { version: number }, { version, saveOverChanges }: ShiftSaveCheck) {
  if (saveOverChanges || version === undefined) {
    return false;
  }
  return shift.version !== version;
}
