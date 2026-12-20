import { z } from 'zod';
import { bankHolidaySchema } from '../venue/bank-holiday.js';
import { formatTime } from '../time/date-time.js';
import { departmentPathSchema } from '../venue/department.js';
import { notifiedBy } from '../venue/plan.js';
import { restWarningSchema } from './rest.js';
import { maximumHoursWarningSchema, staffMemberWeekHoursSchema } from './maximum-hours.js';
import type { DepartmentSpecialDayRule } from '../venue/special-day.js';
import { specialDayOn } from '../venue/special-day-rule.js';
import { unavailableWarningSchema, weekUnavailableSchema } from '../staff/unavailable-clash.js';
import { optionalText, validationMessage, type ValidationMessageKey } from '../system/validation.js';
import { venuePathSchema } from '../venue/venue.js';
import {
  isOnQuarterHour,
  QUARTER_HOUR_MINUTES,
  WALL_CLOCK_TIME,
  wallClockTimeSchema,
} from '../time/wall-clock-time.js';
import {
  addDays,
  isLocalDate,
  isWeekStart,
  localDateOf,
  zonedTimeToUtc,
  zonedTimeToUtcWhenAmbiguous,
} from '../time/week.js';

export const MAX_SHIFT_HOURS = 16;
export const SHIFT_NOTES_MAX_LENGTH = 500;

const HOUR_MS = 3_600_000;
const MINUTE_MS = 60_000;

type ShiftEndsAtArguments = {
  localDate: string;
  startTime: string;
  endTime: string;
  timeZone: string;
};

export function shiftEndsAt({ localDate, startTime, endTime, timeZone }: ShiftEndsAtArguments): Date {
  const startsAt = zonedTimeToUtc({ localDate, time: startTime, timeZone });
  const nextDay = zonedTimeToUtc({ localDate: addDays(localDate, 1), time: endTime, timeZone });
  const sameDay = [
    zonedTimeToUtcWhenAmbiguous({ localDate, time: endTime, timeZone, disambiguation: 'earlier' }),
    zonedTimeToUtcWhenAmbiguous({ localDate, time: endTime, timeZone, disambiguation: 'later' }),
  ];
  return sameDay.find((endsAt) => endsAt > startsAt) ?? nextDay;
}

interface ClosePeriod {
  opensAt: string;
  closesAt: string;
}

export interface DepartmentClose {
  timeZone: string;
  periods: (ClosePeriod & { weekday: number })[];
  specialDays: DepartmentSpecialDayRule[];
  closeDownMinutes: number;
}

function isoWeekdayOf(localDate: string): number {
  return new Date(`${localDate}T12:00:00Z`).getUTCDay() || 7;
}

function specialDayPeriodsOn(localDate: string, { specialDays }: DepartmentClose): ClosePeriod[] | null {
  const specialDay = specialDayOn(localDate, specialDays);
  if (!specialDay || specialDay.keepsUsualHours) {
    return null;
  }
  return specialDay.periods;
}

export function openingPeriodsOn(localDate: string, departmentClose: DepartmentClose): ClosePeriod[] {
  return (
    specialDayPeriodsOn(localDate, departmentClose) ??
    departmentClose.periods.filter(({ weekday }) => weekday === isoWeekdayOf(localDate))
  );
}

export function firstOpeningTimeOn(localDate: string, departmentClose: DepartmentClose): string | null {
  const opensAt = openingPeriodsOn(localDate, departmentClose).map((period) => period.opensAt);
  return opensAt.toSorted()[0] ?? null;
}

export const closedBy = { specialDay: 'specialDay', usualWeek: 'usualWeek' } as const;

export type ClosedDay =
  { closedBy: typeof closedBy.specialDay } | { closedBy: typeof closedBy.usualWeek; weekday: number };

export function closedDayOn(localDate: string, departmentClose: DepartmentClose): ClosedDay | null {
  const specialDayPeriods = specialDayPeriodsOn(localDate, departmentClose);
  if (specialDayPeriods) {
    return specialDayPeriods.length === 0 ? { closedBy: closedBy.specialDay } : null;
  }
  const hasOpeningHours = departmentClose.periods.length > 0;
  const weekday = isoWeekdayOf(localDate);
  const doesOpenThatWeekday = departmentClose.periods.some((period) => period.weekday === weekday);
  return hasOpeningHours && !doesOpenThatWeekday ? { closedBy: closedBy.usualWeek, weekday } : null;
}

type HasShiftStartedArguments = { date: string; startTime: string };

export function hasShiftStarted({ date, startTime }: HasShiftStartedArguments, timeZone: string, now: Date): boolean {
  if (!isLocalDate(date) || !WALL_CLOCK_TIME.test(startTime)) {
    return false;
  }
  return zonedTimeToUtc({ localDate: date, time: startTime, timeZone }) <= now;
}

export function closesOn(localDate: string, departmentClose: DepartmentClose): Date[] {
  const { timeZone } = departmentClose;
  const dayStarts = zonedTimeToUtc({ localDate, time: '00:00', timeZone });
  return [addDays(localDate, -1), localDate]
    .flatMap((date) =>
      openingPeriodsOn(date, departmentClose).map(({ opensAt, closesAt }) =>
        shiftEndsAt({ localDate: date, startTime: opensAt, endTime: closesAt, timeZone }),
      ),
    )
    .filter((closesAt) => closesAt > dayStarts)
    .toSorted((a, b) => a.getTime() - b.getTime());
}

function endAfterFirstClose(startsAt: Date, closesAt: Date[], closeDownMinutes: number): Date | null {
  const close = closesAt.find((closeAt) => closeAt > startsAt);
  return close ? new Date(close.getTime() + closeDownMinutes * MINUTE_MS) : null;
}

export function untilCloseEndsAt(startsAt: Date, departmentClose: DepartmentClose): Date | null {
  const startDate = localDateOf(startsAt, departmentClose.timeZone);
  return endAfterFirstClose(startsAt, closesOn(startDate, departmentClose), departmentClose.closeDownMinutes);
}

const closedDaySchema = z.discriminatedUnion('closedBy', [
  z.object({ closedBy: z.literal(closedBy.specialDay) }),
  z.object({ closedBy: z.literal(closedBy.usualWeek), weekday: z.number().int().min(1).max(7) }),
]);

const dayClosesSchema = z.object({
  date: z.string().refine(isLocalDate),
  closedDay: closedDaySchema.nullable(),
  closesAt: z.array(z.iso.datetime()),
});

const departmentClosesSchema = z.object({
  departmentId: z.uuid(),
  closeDownMinutes: z.number().int().nonnegative(),
  days: z.array(dayClosesSchema),
});

type DepartmentCloses = z.infer<typeof departmentClosesSchema>;

export interface WeekCloses extends Omit<DepartmentCloses, 'departmentId'> {
  timeZone: string;
}

function closesOfDay(localDate: string, weekCloses: WeekCloses) {
  return weekCloses.days.find(({ date }) => date === localDate);
}

export function untilCloseEndIn(startsAt: Date, weekCloses: WeekCloses): Date | null {
  const day = closesOfDay(localDateOf(startsAt, weekCloses.timeZone), weekCloses);
  const closesAt = (day?.closesAt ?? []).map((closeAt) => new Date(closeAt));
  return endAfterFirstClose(startsAt, closesAt, weekCloses.closeDownMinutes);
}

export function closedDayIn(localDate: string, weekCloses: WeekCloses): ClosedDay | null {
  return closesOfDay(localDate, weekCloses)?.closedDay ?? null;
}

type ShiftTimesOneWeekLaterArguments = { startsAt: Date; endsAt: Date };

export function shiftTimesOneWeekLater(
  { startsAt, endsAt }: ShiftTimesOneWeekLaterArguments,
  timeZone: string,
): { startsAt: Date; endsAt: Date } {
  const localDate = addDays(localDateOf(startsAt, timeZone), 7);
  const startTime = formatTime(startsAt, { timeZone });
  const endTime = formatTime(endsAt, { timeZone });
  return {
    startsAt: zonedTimeToUtc({ localDate, time: startTime, timeZone }),
    endsAt: shiftEndsAt({ localDate, startTime, endTime, timeZone }),
  };
}

export function shiftTimesIssue(startsAt: Date, endsAt: Date): ValidationMessageKey | null {
  const lengthMs = endsAt.getTime() - startsAt.getTime();
  if (lengthMs <= 0) {
    return validationMessage.shiftEndsBeforeStart;
  }
  if (lengthMs > MAX_SHIFT_HOURS * HOUR_MS) {
    return validationMessage.shiftTooLong;
  }
  return null;
}

const QUARTER_HOURS_PER_DAY = (24 * 60) / QUARTER_HOUR_MINUTES;

const pad = (value: number) => String(value).padStart(2, '0');

function quarterHourTime(quarterHour: number): string {
  const minutes = (quarterHour % QUARTER_HOURS_PER_DAY) * QUARTER_HOUR_MINUTES;
  return `${pad(Math.floor(minutes / 60))}:${pad(minutes % 60)}`;
}

export function quarterHourTimes(): string[] {
  return Array.from({ length: QUARTER_HOURS_PER_DAY }, (_, quarterHour) => quarterHourTime(quarterHour));
}

export interface EndTimeOption {
  time: string;
  nextDay: boolean;
  lengthMinutes: number | null;
}

export function endTimeOptions(startTime: string): EndTimeOption[] {
  const times = quarterHourTimes();
  const startQuarterHour = times.indexOf(startTime);
  if (startQuarterHour === -1) {
    return times.map((time) => ({ time, nextDay: false, lengthMinutes: null }));
  }
  return Array.from({ length: QUARTER_HOURS_PER_DAY - 1 }, (_, index) => {
    const quarterHoursOn = index + 1;
    const quarterHour = startQuarterHour + quarterHoursOn;
    return {
      time: quarterHourTime(quarterHour),
      nextDay: quarterHour >= QUARTER_HOURS_PER_DAY,
      lengthMinutes: quarterHoursOn * QUARTER_HOUR_MINUTES,
    };
  });
}

type ShiftInterval = Pick<Shift, 'startsAt' | 'endsAt'>;

function shiftsOverlap(a: ShiftInterval, b: ShiftInterval): boolean {
  return new Date(a.startsAt) < new Date(b.endsAt) && new Date(b.startsAt) < new Date(a.endsAt);
}

function refineShiftTimes(path: string) {
  return ({ startsAt, endsAt }: ShiftInterval, context: z.RefinementCtx) => {
    const issue = shiftTimesIssue(new Date(startsAt), new Date(endsAt));
    if (issue) {
      context.addIssue({ code: 'custom', path: [path], message: issue });
    }
  };
}

const shiftInstantSchema = z.iso.datetime().refine((value) => {
  const instant = new Date(value);
  return (
    instant.getUTCSeconds() === 0 && instant.getUTCMilliseconds() === 0 && isOnQuarterHour(instant.getUTCMinutes())
  );
}, validationMessage.shiftQuarterHour);

const shiftRoleIdSchema = z
  .union([z.literal(''), z.uuid()])
  .nullish()
  .transform((roleId) => roleId || null);
const shiftNotesSchema = optionalText(SHIFT_NOTES_MAX_LENGTH, validationMessage.shiftNotesTooLong);

const shiftRequestFields = {
  staffMemberId: z.uuid(),
  startsAt: shiftInstantSchema,
  roleId: shiftRoleIdSchema,
  notes: shiftNotesSchema,
};

export const shiftRequestSchema = z.union([
  z.object({ ...shiftRequestFields, untilClose: z.literal(true) }),
  z
    .object({
      ...shiftRequestFields,
      untilClose: z.literal(false).default(false),
      endsAt: shiftInstantSchema,
    })
    .superRefine(refineShiftTimes('endsAt')),
]);

export type ShiftRequest = z.output<typeof shiftRequestSchema>;

const weekStartSchema = z.string().refine(isWeekStart);

export const weekPathSchema = venuePathSchema.extend({ weekStart: weekStartSchema });

export const departmentWeekPathSchema = departmentPathSchema.extend({ weekStart: weekStartSchema });

export const departmentWeekShiftPathSchema = departmentWeekPathSchema.extend({ shiftId: z.uuid() });

export const departmentWeekRowPathSchema = departmentWeekPathSchema.extend({ staffMemberId: z.uuid() });

export interface ShiftDepartmentChoice {
  staffMemberId: string;
  roleId: string | null;
}

export function shiftFormSchema(
  closesOfShiftDepartment: (choice: ShiftDepartmentChoice) => WeekCloses,
  existingShifts: Pick<Shift, 'staffMemberId' | 'startsAt' | 'endsAt'>[] = [],
) {
  return z
    .object({
      staffMemberId: z.uuid(validationMessage.required),
      date: z.string().refine(isLocalDate, validationMessage.invalid),
      startTime: wallClockTimeSchema,
      endTime: z.string(),
      untilClose: z.boolean().default(false),
      roleId: shiftRoleIdSchema,
      notes: shiftNotesSchema,
    })
    .superRefine(({ endTime, untilClose }, context) => {
      if (untilClose) {
        return;
      }
      const issues = wallClockTimeSchema.safeParse(endTime).error?.issues ?? [];
      for (const issue of issues) {
        context.addIssue({ code: 'custom', path: ['endTime'], message: issue.message });
      }
    })
    .transform(({ staffMemberId, date, startTime, endTime, untilClose, roleId, notes }, context) => {
      const weekCloses = closesOfShiftDepartment({ staffMemberId, roleId });
      const { timeZone } = weekCloses;
      const startsAt = zonedTimeToUtc({ localDate: date, time: startTime, timeZone });
      const endsAt = untilClose
        ? untilCloseEndIn(startsAt, weekCloses)
        : shiftEndsAt({ localDate: date, startTime, endTime, timeZone });
      if (!endsAt) {
        context.addIssue({
          code: 'custom',
          path: ['untilClose'],
          message: validationMessage.shiftNoClose,
        });
        return z.NEVER;
      }
      return {
        staffMemberId,
        startsAt: startsAt.toISOString(),
        endsAt: endsAt.toISOString(),
        untilClose,
        roleId,
        notes,
      };
    })
    .superRefine((shift, context) => {
      refineShiftTimes(shift.untilClose ? 'untilClose' : 'endTime')(shift, context);
      const doesOverlap = existingShifts.some(
        (existing) => existing.staffMemberId === shift.staffMemberId && shiftsOverlap(existing, shift),
      );
      if (doesOverlap) {
        context.addIssue({
          code: 'custom',
          path: ['root'],
          message: validationMessage.shiftOverlaps,
        });
      }
    })
    .transform(({ untilClose, endsAt, ...shift }): ShiftRequest =>
      untilClose ? { ...shift, untilClose } : { ...shift, untilClose, endsAt },
    );
}

type ShiftFormValuesArguments = {
  shift: Pick<Shift, 'staffMemberId' | 'startsAt' | 'endsAt' | 'untilClose' | 'roleId' | 'notes'>;
  timeZone: string;
  usualRoleId?: string | undefined;
};

export function shiftFormValues({ shift, timeZone, usualRoleId }: ShiftFormValuesArguments) {
  const startsAt = new Date(shift.startsAt);
  return {
    staffMemberId: shift.staffMemberId,
    date: localDateOf(startsAt, timeZone),
    startTime: formatTime(startsAt, { timeZone }),
    endTime: formatTime(new Date(shift.endsAt), { timeZone }),
    untilClose: shift.untilClose,
    roleId: shift.roleId === usualRoleId ? '' : shift.roleId,
    notes: shift.notes ?? '',
  };
}

export const shiftResponseSchema = z.enum(['pending', 'confirmed', 'declined']);

export const shiftResponse = shiftResponseSchema.enum;

export type ShiftResponse = z.infer<typeof shiftResponseSchema>;

export const shiftSchema = z.object({
  id: z.uuid(),
  staffMemberId: z.uuid(),
  startsAt: z.iso.datetime(),
  endsAt: z.iso.datetime(),
  untilClose: z.boolean(),
  roleId: z.uuid(),
  role: z.string(),
  departmentId: z.uuid(),
  notes: z.string().nullable(),
  response: shiftResponseSchema,
  declineReason: z.string().nullable(),
  started: z.boolean(),
  changed: z.boolean(),
  noCloseTime: z.boolean(),
  notFollowingClose: z.literal(true).optional(),
  drafted: z.literal(true).optional(),
});

export type Shift = z.infer<typeof shiftSchema>;

export const rotaRemovedShiftSchema = shiftSchema.pick({
  id: true,
  staffMemberId: true,
  startsAt: true,
  endsAt: true,
  untilClose: true,
});

export type RotaRemovedShift = z.infer<typeof rotaRemovedShiftSchema>;

export const rotaStatusSchema = z.enum(['draft', 'published']);

export const rotaStatus = rotaStatusSchema.enum;

export const rotaRowSchema = z.object({ staffMemberId: z.uuid(validationMessage.required) });

export type RotaRow = z.infer<typeof rotaRowSchema>;

export const newRotaRowSchema = rotaRowSchema.extend({ roleId: z.uuid(validationMessage.required).optional() });

export type NewRotaRow = z.infer<typeof newRotaRowSchema>;

export const rotaSchema = z.object({
  weekStart: z.string().refine(isWeekStart),
  status: rotaStatusSchema,
  rows: z.array(rotaRowSchema),
  shifts: z.array(shiftSchema),
  removedShifts: z.array(rotaRemovedShiftSchema),
  closedDates: z.array(z.string()),
  bankHolidays: z.array(bankHolidaySchema),
  restWarnings: z.array(restWarningSchema),
  maximumHoursWarnings: z.array(maximumHoursWarningSchema),
  hours: z.array(staffMemberWeekHoursSchema).default([]),
  unavailableWarnings: z.array(unavailableWarningSchema),
  unavailable: weekUnavailableSchema,
  closes: z.array(departmentClosesSchema),
});

export type Rota = z.infer<typeof rotaSchema>;

export const rotaStatusesSchema = z.array(z.object({ departmentId: z.uuid(), status: rotaStatusSchema }));

export type RotaStatuses = z.infer<typeof rotaStatusesSchema>;

export const copyLastWeekResultSchema = z.object({
  rota: rotaSchema,
  skippedShifts: z.number().int().nonnegative(),
});

export type CopyLastWeekResult = z.infer<typeof copyLastWeekResultSchema>;

export const shiftTimesResponseSchema = shiftSchema.pick({
  startsAt: true,
  endsAt: true,
  untilClose: true,
});

export type ShiftTimesResponse = z.infer<typeof shiftTimesResponseSchema>;

export const shiftUpdateKindSchema = z.enum(['added', 'changed', 'removed']);

export const shiftUpdateKind = shiftUpdateKindSchema.enum;

export const shiftUpdateSchema = z.discriminatedUnion('kind', [
  shiftTimesResponseSchema.extend({ kind: z.literal(shiftUpdateKind.added) }),
  shiftTimesResponseSchema.extend({ kind: z.literal(shiftUpdateKind.removed) }),
  shiftTimesResponseSchema.extend({
    kind: z.literal(shiftUpdateKind.changed),
    previous: shiftTimesResponseSchema,
  }),
]);

export type ShiftUpdate = z.infer<typeof shiftUpdateSchema>;

export const emailStatusSchema = z.enum(['sent', 'no_email', 'failed']);

export const emailStatus = emailStatusSchema.enum;

export type EmailStatus = z.infer<typeof emailStatusSchema>;

const staffLinkEmailSchema = z.object({
  staffMemberId: z.uuid(),
  name: z.string(),
  status: emailStatusSchema,
  staffLinkToken: z.string().nullable(),
});

export type StaffLinkEmail = z.infer<typeof staffLinkEmailSchema>;

const staffLinkEmailWithUpdatesSchema = staffLinkEmailSchema.extend({ updates: z.array(shiftUpdateSchema) });

export type StaffLinkEmailWithUpdates = z.infer<typeof staffLinkEmailWithUpdatesSchema>;

const staffMemberToNotifySchema = z.object({
  staffMemberId: z.uuid(),
  name: z.string(),
  staffLinkToken: z.string(),
});

export type StaffMemberToNotify = z.infer<typeof staffMemberToNotifySchema>;

const staffMemberToUpdateSchema = staffMemberToNotifySchema.extend({
  updates: z.array(shiftUpdateSchema),
});

export type StaffMemberToUpdate = z.infer<typeof staffMemberToUpdateSchema>;

const rotaReadyNotifiedResultSchema = z.object({
  notifiedBy: z.literal(notifiedBy.rota_ready),
  emails: z.array(staffLinkEmailSchema),
});

export const publishResultSchema = z.discriminatedUnion('notifiedBy', [
  z.object({
    notifiedBy: z.literal(notifiedBy.owner),
    staffMembers: z.array(staffMemberToNotifySchema),
  }),
  rotaReadyNotifiedResultSchema,
]);

export type PublishResult = z.infer<typeof publishResultSchema>;

export const sendUpdatesResultSchema = z.discriminatedUnion('notifiedBy', [
  z.object({
    notifiedBy: z.literal(notifiedBy.owner),
    staffMembers: z.array(staffMemberToUpdateSchema),
  }),
  z.object({
    notifiedBy: z.literal(notifiedBy.rota_ready),
    emails: z.array(staffLinkEmailWithUpdatesSchema),
  }),
]);

export type SendUpdatesResult = z.infer<typeof sendUpdatesResultSchema>;
