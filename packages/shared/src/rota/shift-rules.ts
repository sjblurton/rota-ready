import { z } from 'zod';
import { dailyRestBreaches } from './rest.js';
import { maximumHoursBreach } from './maximum-hours.js';
import { closedDayOn, closesOn, latestShiftEnd, type DepartmentClose } from './shift-times.js';
import { unavailableClashesOf, type Interval, type StaffMemberUnavailable } from '../staff/unavailable-clash.js';
import { isLocalDate, localDateOf, weekStartOf } from '../time/week.js';

const MINUTE_MS = 60_000;

export const shiftRuleCodeSchema = z.enum([
  'overlaps',
  'unavailable',
  'over_maximum_hours',
  'daily_rest',
  'venue_closed',
  'role_not_worked',
]);

export const shiftRuleCode = shiftRuleCodeSchema.enum;

export const shiftValidityCodeSchema = z.enum([
  'bad_proposal',
  'unknown_staff_member',
  'outside_week',
  'already_started',
  'rota_published',
  'staff_member_left',
  'role_not_in_department',
  'no_close',
  'bad_times',
  'sixth_day',
]);

export const shiftValidityCode = shiftValidityCodeSchema.enum;

export const shiftSkipCodeSchema = z.union([shiftRuleCodeSchema, shiftValidityCodeSchema]);

export const shiftSkipCode = { ...shiftRuleCode, ...shiftValidityCode } as const;

export type ShiftSkipCode = z.infer<typeof shiftSkipCodeSchema>;

export const shiftSkipSchema = z.object({
  code: shiftSkipCodeSchema,
  minutes: z.number().int().nonnegative().optional(),
  date: z.string().refine(isLocalDate).optional(),
  department: z.string().optional(),
});

export type ShiftSkip = z.infer<typeof shiftSkipSchema>;

export const receivedShiftSkipSchema = shiftSkipSchema.extend({ code: z.string() });

export type ReceivedShiftSkip = z.infer<typeof receivedShiftSkipSchema>;

export interface ShiftRuleInput {
  shift: Interval;
  timeZone: string;
  departmentClose: DepartmentClose;
  staffMember: { maximumMinutes: number | null; canWorkRole: boolean; unavailable: StaffMemberUnavailable };
  otherShifts: (Interval & { department: string })[];
}

function overlaps(shift: Interval, other: Interval) {
  return shift.startsAt < other.endsAt && other.startsAt < shift.endsAt;
}

function overlapsRule({ shift, otherShifts }: ShiftRuleInput): ShiftSkip[] {
  const clash = otherShifts.find((other) => overlaps(shift, other));
  return clash ? [{ code: shiftRuleCode.overlaps, department: clash.department }] : [];
}

function unavailableRule({ shift, timeZone, staffMember }: ShiftRuleInput): ShiftSkip[] {
  const [clash] = unavailableClashesOf(shift, staffMember.unavailable, timeZone);
  return clash ? [{ code: shiftRuleCode.unavailable, date: clash.date }] : [];
}

function maximumHoursRule({ shift, timeZone, staffMember, otherShifts }: ShiftRuleInput): ShiftSkip[] {
  const week = weekStartOf(shift.startsAt, timeZone);
  const inWeek = otherShifts.filter(({ startsAt }) => weekStartOf(startsAt, timeZone) === week);
  const breach = maximumHoursBreach(staffMember.maximumMinutes, [...inWeek, shift]);
  return breach
    ? [{ code: shiftRuleCode.over_maximum_hours, minutes: breach.workedMinutes - breach.maximumMinutes }]
    : [];
}

function dailyRestRule({ shift, otherShifts }: ShiftRuleInput): ShiftSkip[] {
  const candidate = { ...shift };
  const restMinutes = dailyRestBreaches([...otherShifts, candidate])
    .filter(({ before, after }) => before === candidate || after === candidate)
    .map(({ restMinutes: rest }) => rest)
    .filter((rest) => rest >= 0);
  return restMinutes.length > 0 ? [{ code: shiftRuleCode.daily_rest, minutes: Math.min(...restMinutes) }] : [];
}

function venueClosedRule({ shift, timeZone, departmentClose }: ShiftRuleInput): ShiftSkip[] {
  const date = localDateOf(shift.startsAt, timeZone);
  if (closedDayOn(date, departmentClose)) {
    return [{ code: shiftRuleCode.venue_closed, date }];
  }
  const latestEnd = latestShiftEnd(closesOn(date, departmentClose), departmentClose.closeDownMinutes);
  if (!latestEnd) {
    return [];
  }
  const minutesPast = Math.ceil((shift.endsAt.getTime() - latestEnd.getTime()) / MINUTE_MS);
  return minutesPast > 0 ? [{ code: shiftRuleCode.venue_closed, date, minutes: minutesPast }] : [];
}

function roleNotWorkedRule({ staffMember }: ShiftRuleInput): ShiftSkip[] {
  return staffMember.canWorkRole ? [] : [{ code: shiftRuleCode.role_not_worked }];
}

export function brokenShiftRules(input: ShiftRuleInput): ShiftSkip[] {
  return [overlapsRule, unavailableRule, maximumHoursRule, dailyRestRule, venueClosedRule, roleNotWorkedRule].flatMap(
    (rule) => rule(input),
  );
}
