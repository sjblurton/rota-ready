import { MOST_DAYS_A_WEEK, minutesWorked, weekStartOf, weekStartOfDate } from '@rota-ready/shared';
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

type ExtraDayNumberArguments = { dates: string[]; date: string; weekStart: string };

export function extraDayNumber({ dates, date, weekStart }: ExtraDayNumberArguments) {
  const daysBefore = new Set(dates.filter((worked) => weekStartOfDate(worked) === weekStart));
  if (daysBefore.has(date) || daysBefore.size < MOST_DAYS_A_WEEK) {
    return null;
  }
  return daysBefore.size + 1;
}

type AddedReplyArguments = {
  staffMember: string;
  turnedUntilClose: boolean;
  shifts: BookedShift[];
  maximumMinutes: number | null;
  extraDay: number | null;
};

export function addedReply({ staffMember, turnedUntilClose, shifts, maximumMinutes, extraDay }: AddedReplyArguments) {
  const added = turnedUntilClose ? 'Added, as Until close' : 'Added';
  const ofMaximum = maximumMinutes === null ? '' : ` of ${duration(maximumMinutes)}`;
  const sixth = extraDay
    ? `. That is day ${String(extraDay)} for them this Week: name them in your reply and say why nobody else could take this Shift`
    : '';
  return `${added}. ${staffMember}: ${timeBooked(shifts)}${ofMaximum}${sixth}`;
}
