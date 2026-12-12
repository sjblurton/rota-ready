import { unavailableDaysSchema, type UnavailableEveryWeek } from '@rota-ready/shared';
import { wallClockTime } from '#src/features/opening-hours/opening-hours-data.js';

export const unavailableEveryWeekColumns = {
  id: true,
  staffMemberId: true,
  days: true,
  startsAt: true,
  endsAt: true,
} as const;

interface UnavailableEveryWeekRow {
  id: string;
  staffMemberId: string;
  days: string;
  startsAt: Date | null;
  endsAt: Date | null;
}

export function unavailableEveryWeekOf({
  id,
  staffMemberId,
  days,
  startsAt,
  endsAt,
}: UnavailableEveryWeekRow): UnavailableEveryWeek {
  return {
    id,
    staffMemberId,
    days: unavailableDaysSchema.parse(days),
    startsAt: startsAt && wallClockTime(startsAt),
    endsAt: endsAt && wallClockTime(endsAt),
  };
}
