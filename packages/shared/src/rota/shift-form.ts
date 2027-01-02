import { z } from 'zod';
import { formatTime } from '../time/date-time.js';
import { optionalText, validationMessage } from '../system/validation.js';
import { isOnQuarterHour, wallClockTimeSchema } from '../time/wall-clock-time.js';
import { isLocalDate, localDateOf, zonedTimeToUtc } from '../time/week.js';
import type { Shift } from './shift.js';
import { shiftEndsAt, shiftTimesIssue, untilCloseEndIn, type WeekCloses } from './shift-times.js';

export const SHIFT_NOTES_MAX_LENGTH = 500;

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

export const shiftSaveCheckSchema = z.object({
  version: z.int().positive().optional(),
});

export type ShiftSaveCheck = z.output<typeof shiftSaveCheckSchema>;

export const shiftEditRequestSchema = z.intersection(shiftRequestSchema, shiftSaveCheckSchema);

export const restBeforeSavingRequestSchema = z.intersection(
  shiftRequestSchema,
  z.object({ shiftId: z.uuid().optional() }),
);

export interface ShiftDepartmentChoice {
  staffMemberId: string;
  roleId: string | null;
}

interface ShiftFormOfArguments {
  closesOfShiftDepartment: (choice: ShiftDepartmentChoice) => WeekCloses;
  existingShifts: Pick<Shift, 'staffMemberId' | 'startsAt' | 'endsAt'>[];
  roleIdSchema: typeof shiftRoleIdSchema;
}

function shiftFormOf({ closesOfShiftDepartment, existingShifts, roleIdSchema }: ShiftFormOfArguments) {
  return z
    .object({
      staffMemberId: z.uuid(validationMessage.required),
      date: z.string().refine(isLocalDate, validationMessage.invalid),
      startTime: wallClockTimeSchema,
      endTime: z.string(),
      untilClose: z.boolean().default(false),
      roleId: roleIdSchema,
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

export function shiftFormSchema(
  closesOfShiftDepartment: ShiftFormOfArguments['closesOfShiftDepartment'],
  existingShifts: ShiftFormOfArguments['existingShifts'] = [],
) {
  return shiftFormOf({ closesOfShiftDepartment, existingShifts, roleIdSchema: shiftRoleIdSchema });
}

export function shiftFormSchemaNeedingRole(
  closesOfShiftDepartment: ShiftFormOfArguments['closesOfShiftDepartment'],
  existingShifts: ShiftFormOfArguments['existingShifts'] = [],
) {
  const roleIdSchema = shiftRoleIdSchema.refine(Boolean, validationMessage.required);
  return shiftFormOf({ closesOfShiftDepartment, existingShifts, roleIdSchema });
}
