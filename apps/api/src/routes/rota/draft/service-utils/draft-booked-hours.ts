import { minutesWorked, weekStartOf } from '@rota-ready/shared';

const MINUTES_PER_HOUR = 60;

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

export function hoursBooked(shifts: BookedShift[]) {
  return minutesWorked(shifts) / MINUTES_PER_HOUR;
}

type AddedReplyArguments = { staffMember: string; booked: number; maximum: number | null };

export function addedReply({ staffMember, booked, maximum }: AddedReplyArguments) {
  const ofMaximum = maximum === null ? '' : ` of ${maximum}`;
  return `Added. ${staffMember}: ${booked}${ofMaximum} h`;
}
