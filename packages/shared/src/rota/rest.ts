import { z } from 'zod';
import { addDays, zonedTimeToUtc } from '../time/week.js';

export const DAILY_REST_HOURS = 11;
export const WEEKLY_REST_HOURS = 24;
const LONGEST_WORKING_DAY_HOURS = 24 - DAILY_REST_HOURS;

const MINUTE_MS = 60_000;
const MINUTES_PER_HOUR = 60;
const HOUR_MS = MINUTES_PER_HOUR * MINUTE_MS;

interface WorkedTime {
  startsAt: Date;
  endsAt: Date;
}

export interface DailyRestBreach<Worked extends WorkedTime> {
  before: Worked;
  after: Worked;
  restMinutes: number;
}

function byStart(a: WorkedTime, b: WorkedTime) {
  return a.startsAt.getTime() - b.startsAt.getTime();
}

function minutesBetween(from: Date, to: Date) {
  return Math.floor((to.getTime() - from.getTime()) / MINUTE_MS);
}

export function dailyRestBreaches<Worked extends WorkedTime>(
  shiftsOfOneStaffMember: Worked[],
): DailyRestBreach<Worked>[] {
  const shifts = [...shiftsOfOneStaffMember].toSorted(byStart);
  const breaches: DailyRestBreach<Worked>[] = [];
  let workingDayStartsAt = shifts[0]?.startsAt;
  for (const [index, after] of shifts.entries()) {
    const before = shifts[index - 1];
    if (!before || !workingDayStartsAt) {
      continue;
    }
    const restMs = after.startsAt.getTime() - before.endsAt.getTime();
    const workingDayMs = after.endsAt.getTime() - workingDayStartsAt.getTime();
    if (restMs < DAILY_REST_HOURS * HOUR_MS && workingDayMs <= LONGEST_WORKING_DAY_HOURS * HOUR_MS) {
      continue;
    }
    workingDayStartsAt = after.startsAt;
    if (restMs >= DAILY_REST_HOURS * HOUR_MS) {
      continue;
    }
    breaches.push({ before, after, restMinutes: minutesBetween(before.endsAt, after.startsAt) });
  }
  return breaches;
}

type LongestRestInWeekMinutesArguments = { weekStart: string; shiftsOfOneStaffMember: WorkedTime[]; timeZone: string };

function longestRestInWeekMinutes({ weekStart, shiftsOfOneStaffMember, timeZone }: LongestRestInWeekMinutesArguments) {
  const weekBegins = zonedTimeToUtc({ localDate: weekStart, time: '00:00', timeZone });
  const weekEnds = zonedTimeToUtc({ localDate: addDays(weekStart, 7), time: '00:00', timeZone });
  const inWeek = shiftsOfOneStaffMember
    .filter(({ startsAt, endsAt }) => startsAt < weekEnds && endsAt > weekBegins)
    .toSorted(byStart);
  let restSince = weekBegins;
  let longest = 0;
  for (const { startsAt, endsAt } of inWeek) {
    if (startsAt > restSince) {
      longest = Math.max(longest, minutesBetween(restSince, startsAt));
    }
    if (endsAt > restSince) {
      restSince = endsAt;
    }
  }
  if (weekEnds > restSince) {
    longest = Math.max(longest, minutesBetween(restSince, weekEnds));
  }
  return longest;
}

type WeeklyRestBreachArguments = { weekStart: string; shiftsOfOneStaffMember: WorkedTime[]; timeZone: string };

export function weeklyRestBreach({
  weekStart,
  shiftsOfOneStaffMember,
  timeZone,
}: WeeklyRestBreachArguments): { longestRestMinutes: number } | null {
  const longestRestMinutes = longestRestInWeekMinutes({ weekStart, shiftsOfOneStaffMember, timeZone });
  return longestRestMinutes < WEEKLY_REST_HOURS * MINUTES_PER_HOUR ? { longestRestMinutes } : null;
}

const restRuleSchema = z.enum(['daily_rest', 'weekly_rest']);

export const restRule = restRuleSchema.enum;

const restWarningShiftSchema = z.object({
  startsAt: z.iso.datetime(),
  endsAt: z.iso.datetime(),
  untilClose: z.boolean(),
  department: z.string().nullable(),
});

const otherShiftComesSchema = z.enum(['before', 'after']);

export const otherShiftComes = otherShiftComesSchema.enum;

const shortRestSchema = z.object({
  restMinutes: z.number().int().nonnegative(),
  otherShiftComes: otherShiftComesSchema,
  otherShift: restWarningShiftSchema,
});

export type ShortRest = z.infer<typeof shortRestSchema>;

export const restBeforeSavingSchema = z.object({ restWarnings: z.array(shortRestSchema) });

export const restWarningSchema = z.discriminatedUnion('rule', [
  shortRestSchema.extend({ rule: z.literal(restRule.daily_rest), shiftId: z.uuid() }),
  z.object({
    rule: z.literal(restRule.weekly_rest),
    staffMemberId: z.uuid(),
    longestRestMinutes: z.number().int().nonnegative(),
  }),
]);

export type RestWarning = z.infer<typeof restWarningSchema>;
