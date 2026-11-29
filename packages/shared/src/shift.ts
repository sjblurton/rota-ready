import { z } from 'zod';
import { formatTime } from './date-time.js';
import { notifiedBy } from './plan.js';
import { optionalText, validationMessage, type ValidationMessageKey } from './validation.js';
import { addDays, isLocalDate, isWeekStart, localDateOf, zonedTimeToUtc } from './week.js';

export const MAX_SHIFT_HOURS = 16;
export const QUARTER_HOUR_MINUTES = 15;
export const SHIFT_NOTES_MAX_LENGTH = 500;

const HOUR_MS = 3_600_000;
const WALL_CLOCK_TIME = /^([01]\d|2[0-3]):(?<minutes>[0-5]\d)$/;

export function shiftEndsAt(
  localDate: string,
  startTime: string,
  endTime: string,
  timeZone: string,
): Date {
  const startsAt = zonedTimeToUtc(localDate, startTime, timeZone);
  const nextDay = zonedTimeToUtc(addDays(localDate, 1), endTime, timeZone);
  const sameDay = [
    zonedTimeToUtc(localDate, endTime, timeZone, 'earlier'),
    zonedTimeToUtc(localDate, endTime, timeZone, 'later'),
  ];
  return sameDay.find((endsAt) => endsAt > startsAt) ?? nextDay;
}

export function shiftTimesOneWeekLater(
  { startsAt, endsAt }: { startsAt: Date; endsAt: Date },
  timeZone: string,
): { startsAt: Date; endsAt: Date } {
  const localDate = addDays(localDateOf(startsAt, timeZone), 7);
  const startTime = formatTime(startsAt, { timeZone });
  const endTime = formatTime(endsAt, { timeZone });
  return {
    startsAt: zonedTimeToUtc(localDate, startTime, timeZone),
    endsAt: shiftEndsAt(localDate, startTime, endTime, timeZone),
  };
}

export function shiftTimesIssue(startsAt: Date, endsAt: Date): ValidationMessageKey | null {
  const lengthMs = endsAt.getTime() - startsAt.getTime();
  if (lengthMs <= 0) return validationMessage.shiftEndsBeforeStart;
  if (lengthMs > MAX_SHIFT_HOURS * HOUR_MS) return validationMessage.shiftTooLong;
  return null;
}

export function quarterHourTimes(): string[] {
  return Array.from({ length: (24 * 60) / QUARTER_HOUR_MINUTES }, (_, index) => {
    const minutes = index * QUARTER_HOUR_MINUTES;
    const pad = (value: number) => String(value).padStart(2, '0');
    return `${pad(Math.floor(minutes / 60))}:${pad(minutes % 60)}`;
  });
}

function isOnQuarterHour(minutes: number) {
  return minutes % QUARTER_HOUR_MINUTES === 0;
}

type ShiftInterval = Pick<Shift, 'startsAt' | 'endsAt'>;

function shiftsOverlap(a: ShiftInterval, b: ShiftInterval): boolean {
  return new Date(a.startsAt) < new Date(b.endsAt) && new Date(b.startsAt) < new Date(a.endsAt);
}

function refineShiftTimes(path: string) {
  return ({ startsAt, endsAt }: ShiftInterval, context: z.RefinementCtx) => {
    const issue = shiftTimesIssue(new Date(startsAt), new Date(endsAt));
    if (issue) context.addIssue({ code: 'custom', path: [path], message: issue });
  };
}

export const wallClockTimeSchema = z
  .string()
  .min(1, { error: validationMessage.required, abort: true })
  .regex(WALL_CLOCK_TIME, { error: validationMessage.invalid, abort: true })
  .refine(
    (time) => isOnQuarterHour(Number(WALL_CLOCK_TIME.exec(time)?.groups?.minutes)),
    validationMessage.shiftQuarterHour,
  );

const shiftInstantSchema = z.iso.datetime().refine((value) => {
  const instant = new Date(value);
  return (
    instant.getUTCSeconds() === 0 &&
    instant.getUTCMilliseconds() === 0 &&
    isOnQuarterHour(instant.getUTCMinutes())
  );
}, validationMessage.shiftQuarterHour);

const shiftRoleIdSchema = z
  .union([z.literal(''), z.uuid()])
  .nullish()
  .transform((roleId) => roleId || null);
const shiftNotesSchema = optionalText(SHIFT_NOTES_MAX_LENGTH, validationMessage.shiftNotesTooLong);

export const shiftRequestSchema = z
  .object({
    staffMemberId: z.uuid(),
    startsAt: shiftInstantSchema,
    endsAt: shiftInstantSchema,
    roleId: shiftRoleIdSchema,
    notes: shiftNotesSchema,
  })
  .superRefine(refineShiftTimes('endsAt'));

export type ShiftRequest = z.output<typeof shiftRequestSchema>;

export function shiftFormSchema(
  timeZone: string,
  existingShifts: Pick<Shift, 'staffMemberId' | 'startsAt' | 'endsAt'>[] = [],
) {
  return z
    .object({
      staffMemberId: z.uuid(validationMessage.required),
      date: z.string().refine(isLocalDate, validationMessage.invalid),
      startTime: wallClockTimeSchema,
      endTime: wallClockTimeSchema,
      roleId: shiftRoleIdSchema,
      notes: shiftNotesSchema,
    })
    .transform(({ staffMemberId, date, startTime, endTime, roleId, notes }) => ({
      staffMemberId,
      startsAt: zonedTimeToUtc(date, startTime, timeZone).toISOString(),
      endsAt: shiftEndsAt(date, startTime, endTime, timeZone).toISOString(),
      roleId,
      notes,
    }))
    .superRefine(refineShiftTimes('endTime'))
    .superRefine((shift, context) => {
      const overlaps = existingShifts.some(
        (existing) =>
          existing.staffMemberId === shift.staffMemberId && shiftsOverlap(existing, shift),
      );
      if (overlaps) {
        context.addIssue({
          code: 'custom',
          path: ['root'],
          message: validationMessage.shiftOverlaps,
        });
      }
    });
}

export function shiftFormValues(
  shift: Pick<Shift, 'staffMemberId' | 'startsAt' | 'endsAt' | 'roleId' | 'notes'>,
  timeZone: string,
  usualRoleId?: string,
) {
  const startsAt = new Date(shift.startsAt);
  return {
    staffMemberId: shift.staffMemberId,
    date: localDateOf(startsAt, timeZone),
    startTime: formatTime(startsAt, { timeZone }),
    endTime: formatTime(new Date(shift.endsAt), { timeZone }),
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
  roleId: z.uuid(),
  role: z.string(),
  notes: z.string().nullable(),
  response: shiftResponseSchema,
  declineReason: z.string().nullable(),
  started: z.boolean(),
  changed: z.boolean(),
});

export type Shift = z.infer<typeof shiftSchema>;

export const rotaRemovedShiftSchema = shiftSchema.pick({
  id: true,
  staffMemberId: true,
  startsAt: true,
  endsAt: true,
});

export type RotaRemovedShift = z.infer<typeof rotaRemovedShiftSchema>;

export const rotaStatusSchema = z.enum(['draft', 'published']);

export const rotaStatus = rotaStatusSchema.enum;

export const rotaSchema = z.object({
  weekStart: z.string().refine(isWeekStart),
  status: rotaStatusSchema,
  shifts: z.array(shiftSchema),
  removedShifts: z.array(rotaRemovedShiftSchema),
});

export type Rota = z.infer<typeof rotaSchema>;

export const copyLastWeekResultSchema = z.object({
  rota: rotaSchema,
  skippedShifts: z.number().int().nonnegative(),
});

export type CopyLastWeekResult = z.infer<typeof copyLastWeekResultSchema>;

const shiftTimesSchema = z.object({
  startsAt: z.iso.datetime(),
  endsAt: z.iso.datetime(),
});

export const shiftUpdateKindSchema = z.enum(['added', 'changed', 'removed']);

export const shiftUpdateKind = shiftUpdateKindSchema.enum;

export const shiftUpdateSchema = z.discriminatedUnion('kind', [
  shiftTimesSchema.extend({ kind: z.literal(shiftUpdateKind.added) }),
  shiftTimesSchema.extend({ kind: z.literal(shiftUpdateKind.removed) }),
  shiftTimesSchema.extend({
    kind: z.literal(shiftUpdateKind.changed),
    previous: shiftTimesSchema,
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
});

export type StaffLinkEmail = z.infer<typeof staffLinkEmailSchema>;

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
  rotaReadyNotifiedResultSchema,
]);

export type SendUpdatesResult = z.infer<typeof sendUpdatesResultSchema>;
