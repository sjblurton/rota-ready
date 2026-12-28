import { z } from 'zod';
import { apiErrorCodeSchema, otherDepartmentShiftSchema } from '../system/api-error.js';
import { shiftSchema } from './shift.js';
import { shiftRequestSchema, type ShiftRequest } from './shift-form.js';
import { MAX_SHIFT_HOURS } from './shift-times.js';

const DAYS_IN_WEEK = 7;
const LONGEST_SHIFT_MS = MAX_SHIFT_HOURS * 3_600_000;

function isOneStaffMemberInOneRole(shifts: ShiftRequest[]): boolean {
  return shifts.every(
    ({ staffMemberId, roleId }) => staffMemberId === shifts[0]?.staffMemberId && roleId === shifts[0].roleId,
  );
}

function canNeverOverlapEachOther(shifts: ShiftRequest[]): boolean {
  const starts = shifts.map(({ startsAt }) => Date.parse(startsAt)).toSorted((a, b) => a - b);
  return starts.every((start, index) => index === 0 || start - (starts[index - 1] ?? 0) >= LONGEST_SHIFT_MS);
}

export const shiftDaysRequestSchema = z.object({
  shifts: z
    .array(shiftRequestSchema)
    .min(1)
    .max(DAYS_IN_WEEK)
    .refine(isOneStaffMemberInOneRole)
    .refine(canNeverOverlapEachOther),
});

export type ShiftDaysRequest = z.output<typeof shiftDaysRequestSchema>;

export const refusedShiftDaySchema = z.object({
  startsAt: z.iso.datetime(),
  code: apiErrorCodeSchema.extract([
    'shift_overlaps',
    'shift_overlaps_other_department',
    'shift_no_close',
    'invalid_request',
  ]),
  otherDepartmentShift: otherDepartmentShiftSchema.optional(),
});

export type RefusedShiftDay = z.infer<typeof refusedShiftDaySchema>;

export const shiftDaysSchema = z.object({
  added: z.array(shiftSchema),
  refused: z.array(refusedShiftDaySchema),
});

export type ShiftDays = z.infer<typeof shiftDaysSchema>;
