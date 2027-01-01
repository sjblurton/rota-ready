import type { SeenShift, ShiftSaveCheck } from '@rota-ready/shared';

export function wasChangedSinceSeen(shift: { version: number }, { version }: ShiftSaveCheck) {
  if (version === undefined) {
    return false;
  }
  return shift.version !== version;
}

type HaveShiftsChangedSinceSeenArguments = { shifts: SeenShift[]; seenShifts: SeenShift[] };

export function haveShiftsChangedSinceSeen({ shifts, seenShifts }: HaveShiftsChangedSinceSeenArguments) {
  const seenVersions = new Map(seenShifts.map(({ id, version }) => [id, version]));
  return shifts.length !== seenVersions.size || shifts.some(({ id, version }) => seenVersions.get(id) !== version);
}
