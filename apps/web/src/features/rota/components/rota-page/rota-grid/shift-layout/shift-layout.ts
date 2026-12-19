import { formatShownShiftTimes, localDateOf, type Shift, type ShownShiftTimesFormatOptions } from '@rota-ready/shared';

type PlacedShift = Pick<Shift, 'staffMemberId' | 'startsAt' | 'endsAt' | 'untilClose'>;

export interface ShiftInCell<T extends PlacedShift = Shift> {
  shift: T;
  times: string;
}

export function layOutShifts<T extends PlacedShift>(shifts: T[], format: ShownShiftTimesFormatOptions) {
  const cells = new Map<string, ShiftInCell<T>[]>();
  const byStart = shifts.toSorted((a, b) => a.startsAt.localeCompare(b.startsAt));
  for (const shift of byStart) {
    const startsAt = new Date(shift.startsAt);
    const key = cellKey({ staffMemberId: shift.staffMemberId, day: localDateOf(startsAt, format.timeZone) });
    const times = formatShownShiftTimes(
      { startsAt, endsAt: new Date(shift.endsAt), untilClose: shift.untilClose },
      format,
    );
    cells.set(key, [...(cells.get(key) ?? []), { shift, times }]);
  }
  return ({ staffMemberId, day }: ShiftCell): ShiftInCell<T>[] => cells.get(cellKey({ staffMemberId, day })) ?? [];
}

export type ShiftCell = { staffMemberId: string; day: string };

function cellKey({ staffMemberId, day }: ShiftCell) {
  return `${staffMemberId}/${day}`;
}
