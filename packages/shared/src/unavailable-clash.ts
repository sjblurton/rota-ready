import { Temporal } from 'temporal-polyfill';
import { z } from 'zod';
import { unavailableDateSchema, type UnavailableDate } from './unavailable-date.js';
import {
  unavailableDaysSchema,
  unavailableEveryWeekSchema,
  type UnavailableDays,
  type UnavailableEveryWeek,
} from './unavailable-every-week.js';
import { addDays, isWeekStart, localDateOf, zonedTimeToUtc } from './week.js';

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

function daysInclude(days: UnavailableDays, localDate: string): boolean {
  const isoWeekday = Temporal.PlainDate.from(localDate).dayOfWeek;
  if (days === unavailableDays.every_day) return true;
  if (days === unavailableDays.monday_to_friday) return isoWeekday <= FRIDAY;
  return WEEKDAYS.indexOf(days) + 1 === isoWeekday;
}

export function wholeDaysOf(firstDate: string, lastDate: string, timeZone: string): Interval {
  return {
    startsAt: zonedTimeToUtc(firstDate, MIDNIGHT, timeZone),
    endsAt: zonedTimeToUtc(addDays(lastDate, 1), MIDNIGHT, timeZone),
  };
}

function wholeDay(localDate: string, timeZone: string): Interval {
  return wholeDaysOf(localDate, localDate, timeZone);
}

export interface UnavailableOnDay<Dated, Weekly> {
  allDay: boolean;
  dates: Dated[];
  everyWeek: Weekly[];
}

export function unavailableOn<
  Dated extends StaffMemberUnavailable['dates'][number],
  Weekly extends StaffMemberUnavailable['everyWeek'][number],
>(localDate: string, unavailable: { dates: Dated[]; everyWeek: Weekly[] }): UnavailableOnDay<Dated, Weekly> | null {
  const dates = unavailable.dates.filter(({ firstDate, lastDate }) => firstDate <= localDate && localDate <= lastDate);
  const everyWeek = unavailable.everyWeek.filter(({ days }) => daysInclude(days, localDate));
  if (dates.length === 0 && everyWeek.length === 0) return null;
  const allDay = dates.length > 0 || everyWeek.some(({ startsAt, endsAt }) => startsAt === null && endsAt === null);
  return { allDay, dates, everyWeek };
}

function unavailableTimesOn(localDate: string, unavailable: StaffMemberUnavailable, timeZone: string): Interval[] {
  const day = wholeDay(localDate, timeZone);
  const { dates, everyWeek } = unavailableOn(localDate, unavailable) ?? { dates: [], everyWeek: [] };
  const onDates = dates.length > 0 ? [day] : [];
  const onWeekdays = everyWeek
    .map(({ startsAt, endsAt }) => ({
      startsAt: startsAt ? zonedTimeToUtc(localDate, startsAt, timeZone) : day.startsAt,
      endsAt: endsAt ? zonedTimeToUtc(localDate, endsAt, timeZone) : day.endsAt,
    }));
  return [...onDates, ...onWeekdays];
}

function overlap(a: Interval, b: Interval): boolean {
  return a.startsAt < b.endsAt && b.startsAt < a.endsAt;
}

function localDatesOf({ startsAt, endsAt }: Interval, timeZone: string): string[] {
  const lastDate = localDateOf(new Date(endsAt.getTime() - 1), timeZone);
  const dates: string[] = [];
  for (let date = localDateOf(startsAt, timeZone); date <= lastDate; date = addDays(date, 1)) dates.push(date);
  return dates;
}

export function unavailableClashDays(shift: Interval, unavailable: StaffMemberUnavailable, timeZone: string): string[] {
  return localDatesOf(shift, timeZone).filter((date) =>
    unavailableTimesOn(date, unavailable, timeZone).some((unavailableTime) => overlap(unavailableTime, shift)),
  );
}

export function unavailableOfStaffMember(
  staffMemberId: string,
  { dates, everyWeek }: { dates: UnavailableDate[]; everyWeek: UnavailableEveryWeek[] },
): StaffMemberUnavailable {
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
