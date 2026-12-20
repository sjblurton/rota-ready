import { Temporal } from 'temporal-polyfill';
import { z } from 'zod';
import { unavailableDateSchema, type UnavailableDate } from './unavailable-date.js';
import {
  unavailableDaysSchema,
  unavailableEveryWeekSchema,
  type UnavailableDays,
  type UnavailableEveryWeek,
} from './unavailable-every-week.js';
import { addDays, isLocalDate, isWeekStart, localDateOf, zonedTimeToUtc } from '../time/week.js';

export interface StaffMemberUnavailable {
  dates: Pick<UnavailableDate, 'firstDate' | 'lastDate'>[];
  everyWeek: Pick<UnavailableEveryWeek, 'days' | 'startsAt' | 'endsAt'>[];
}

export interface Interval {
  startsAt: Date;
  endsAt: Date;
}

const MIDNIGHT = '00:00';
const FRIDAY = 5;
const unavailableDays = unavailableDaysSchema.enum;
const WEEKDAYS: readonly UnavailableDays[] = [
  unavailableDays.monday,
  unavailableDays.tuesday,
  unavailableDays.wednesday,
  unavailableDays.thursday,
  unavailableDays.friday,
  unavailableDays.saturday,
  unavailableDays.sunday,
];

export function unavailableDaysInclude(days: UnavailableDays, localDate: string): boolean {
  if (days === unavailableDays.every_day) {
    return true;
  }
  const isoWeekday = Temporal.PlainDate.from(localDate).dayOfWeek;
  if (days === unavailableDays.monday_to_friday) {
    return isoWeekday <= FRIDAY;
  }
  return WEEKDAYS.indexOf(days) + 1 === isoWeekday;
}

type WholeDaysOfArguments = { firstDate: string; lastDate: string; timeZone: string };

export function wholeDaysOf({ firstDate, lastDate, timeZone }: WholeDaysOfArguments): Interval {
  return {
    startsAt: zonedTimeToUtc({ localDate: firstDate, time: MIDNIGHT, timeZone }),
    endsAt: zonedTimeToUtc({ localDate: addDays(lastDate, 1), time: MIDNIGHT, timeZone }),
  };
}

type WholeDayArguments = { localDate: string; timeZone: string };

function wholeDay({ localDate, timeZone }: WholeDayArguments): Interval {
  return wholeDaysOf({ firstDate: localDate, lastDate: localDate, timeZone });
}

export interface UnavailableOnDay<Dated, Weekly> {
  allDay: boolean;
  dates: Dated[];
  everyWeek: Weekly[];
}

type UnavailableOnArguments<Dated, Weekly> = { dates: Dated[]; everyWeek: Weekly[] };

export function unavailableOn<
  Dated extends StaffMemberUnavailable['dates'][number],
  Weekly extends StaffMemberUnavailable['everyWeek'][number],
>(localDate: string, unavailable: UnavailableOnArguments<Dated, Weekly>): UnavailableOnDay<Dated, Weekly> | null {
  const dates = unavailable.dates.filter(({ firstDate, lastDate }) => firstDate <= localDate && localDate <= lastDate);
  const everyWeek = unavailable.everyWeek.filter(({ days }) => unavailableDaysInclude(days, localDate));
  if (dates.length === 0 && everyWeek.length === 0) {
    return null;
  }
  const isAllDay = dates.length > 0 || everyWeek.some(({ startsAt, endsAt }) => startsAt === null && endsAt === null);
  return { allDay: isAllDay, dates, everyWeek };
}

function overlap(a: Interval, b: Interval): boolean {
  return a.startsAt < b.endsAt && b.startsAt < a.endsAt;
}

function localDatesOf({ startsAt, endsAt }: Interval, timeZone: string): string[] {
  const lastDate = localDateOf(new Date(endsAt.getTime() - 1), timeZone);
  const dates: string[] = [];
  for (let date = localDateOf(startsAt, timeZone); date <= lastDate; date = addDays(date, 1)) {
    dates.push(date);
  }
  return dates;
}

export type UnavailableTimes = Pick<UnavailableEveryWeek, 'startsAt' | 'endsAt'>;

const unavailableClashSchema = z.object({
  date: z.string().refine(isLocalDate),
  allDay: z.boolean(),
  times: z.array(unavailableEveryWeekSchema.pick({ startsAt: true, endsAt: true })),
});

export type UnavailableClash = z.infer<typeof unavailableClashSchema>;

export const unavailableWarningSchema = z.object({
  shiftId: z.uuid(),
  clashes: z.array(unavailableClashSchema).min(1),
});

export type UnavailableWarning = z.infer<typeof unavailableWarningSchema>;

export const weekUnavailableSchema = z.object({
  dates: z.array(unavailableDateSchema),
  everyWeek: z.array(unavailableEveryWeekSchema),
});

export type WeekUnavailable = z.infer<typeof weekUnavailableSchema>;

type ClashOnArguments = {
  date: string;
  shift: Interval;
  unavailable: StaffMemberUnavailable;
  timeZone: string;
};

function clashOn({ date, shift, unavailable, timeZone }: ClashOnArguments): UnavailableClash | null {
  const day = wholeDay({ localDate: date, timeZone });
  const { dates, everyWeek } = unavailableOn(date, unavailable) ?? { dates: [], everyWeek: [] };
  const clashingEveryWeek = everyWeek.filter(({ startsAt, endsAt }) =>
    overlap(
      {
        startsAt: startsAt ? zonedTimeToUtc({ localDate: date, time: startsAt, timeZone }) : day.startsAt,
        endsAt: endsAt ? zonedTimeToUtc({ localDate: date, time: endsAt, timeZone }) : day.endsAt,
      },
      shift,
    ),
  );
  const isOnDate = dates.length > 0;
  if (!isOnDate && clashingEveryWeek.length === 0) {
    return null;
  }
  const isAllDay = isOnDate || clashingEveryWeek.some(({ startsAt, endsAt }) => startsAt === null && endsAt === null);
  return {
    date,
    allDay: isAllDay,
    times: isAllDay ? [] : clashingEveryWeek.map(({ startsAt, endsAt }) => ({ startsAt, endsAt })),
  };
}

export function unavailableClashesOf(
  shift: Interval,
  unavailable: StaffMemberUnavailable,
  timeZone: string,
): UnavailableClash[] {
  return localDatesOf(shift, timeZone).flatMap((date) => clashOn({ date, shift, unavailable, timeZone }) ?? []);
}

export function unavailableClashDays(shift: Interval, unavailable: StaffMemberUnavailable, timeZone: string): string[] {
  return unavailableClashesOf(shift, unavailable, timeZone).map(({ date }) => date);
}

export function unavailableOfStaffMember(
  staffMemberId: string,
  { dates, everyWeek }: WeekUnavailable,
): WeekUnavailable {
  return {
    dates: dates.filter((entry) => entry.staffMemberId === staffMemberId),
    everyWeek: everyWeek.filter((entry) => entry.staffMemberId === staffMemberId),
  };
}

export const clashingShiftSchema = z.object({
  id: z.uuid(),
  departmentId: z.uuid(),
  weekStart: z.string().refine(isWeekStart),
  startsAt: z.iso.datetime(),
  endsAt: z.iso.datetime(),
  untilClose: z.boolean(),
});

export type ClashingShift = z.infer<typeof clashingShiftSchema>;

const clashingShifts = { clashingShifts: z.array(clashingShiftSchema) };

export const addedUnavailableDateSchema = unavailableDateSchema.extend(clashingShifts);

export type AddedUnavailableDate = z.infer<typeof addedUnavailableDateSchema>;

export const addedUnavailableEveryWeekSchema = unavailableEveryWeekSchema.extend(clashingShifts);

export type AddedUnavailableEveryWeek = z.infer<typeof addedUnavailableEveryWeekSchema>;
