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

type AddedReplyArguments = { staffMember: string; shifts: BookedShift[]; maximumMinutes: number | null };

export function addedReply({ staffMember, shifts, maximumMinutes }: AddedReplyArguments) {
  const ofMaximum = maximumMinutes === null ? '' : ` of ${duration(maximumMinutes)}`;
  return `Added. ${staffMember}: ${timeBooked(shifts)}${ofMaximum}`;
}
