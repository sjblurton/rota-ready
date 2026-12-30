import { minutesWorked, weekStartOf } from '@rota-ready/shared';
import { duration } from './draft-duration.js';

interface BookedShift {
  startsAt: Date;
  endsAt: Date;
}

type ShiftsOfWeekArguments = { weekStart: string; timeZone: string };

export function shiftsOfWeek<Shift extends BookedShift>(
  shifts: Shift[],
  { weekStart, timeZone }: ShiftsOfWeekArguments,
) {
  return shifts.filter(({ startsAt }) => weekStartOf(startsAt, timeZone) === weekStart);
}

export function timeBooked(shifts: BookedShift[]) {
  return duration(minutesWorked(shifts));
}

type AddedReplyArguments = {
  staffMember: string;
  turnedUntilClose: boolean;
  shifts: BookedShift[];
  maximumMinutes: number | null;
};

export function addedReply({ staffMember, turnedUntilClose, shifts, maximumMinutes }: AddedReplyArguments) {
  const added = turnedUntilClose ? 'Added, as Until close' : 'Added';
  const ofMaximum = maximumMinutes === null ? '' : ` of ${duration(maximumMinutes)}`;
  return `${added}. ${staffMember}: ${timeBooked(shifts)}${ofMaximum}`;
}
