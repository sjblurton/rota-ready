import { z } from 'zod';
import { bankHolidaySchema } from '../venue/bank-holiday.js';
import { isWeekStart } from '../time/week.js';
import { rotaStatusSchema } from './rota.js';
import { shiftSchema, shiftTimesResponseSchema } from './shift.js';
import { staffAppSchema } from '../staff/staff-app.js';
import { optionalText, validationMessage } from '../system/validation.js';

export const DECLINE_REASON_MAX_LENGTH = 200;

export const staffLinkSchema = z.object({
  token: z.string().min(1),
});

export type StaffLink = z.infer<typeof staffLinkSchema>;

export const staffLinkPathSchema = z.object({ token: z.string() });

export const staffLinkShiftPathSchema = staffLinkPathSchema.extend({ shiftId: z.uuid() });

export const staffLinkShiftSchema = shiftSchema
  .omit({ version: true, staffMemberId: true, noCloseTime: true, notFollowingClose: true, drafted: true, added: true })
  .extend({
    role: z.string().nullable(),
    changed: z.boolean().optional(),
    roleId: z.uuid().optional(),
    department: z.string(),
    previous: shiftTimesResponseSchema.nullable(),
  });

export type StaffLinkShift = z.infer<typeof staffLinkShiftSchema>;

export const removedShiftSchema = shiftSchema.pick({
  id: true,
  startsAt: true,
  endsAt: true,
  untilClose: true,
});

export type RemovedShift = z.infer<typeof removedShiftSchema>;

export const staffLinkRotaRefSchema = z.object({
  departmentId: z.uuid(),
  weekStart: z.string().refine(isWeekStart),
});

export type StaffLinkRotaRef = z.infer<typeof staffLinkRotaRefSchema>;

export const staffLinkRotaPathSchema = staffLinkPathSchema.extend(staffLinkRotaRefSchema.shape);

export const staffLinkRotaPersonSchema = z.object({ id: z.uuid(), name: z.string(), role: z.string().nullable() });

export type StaffLinkRotaPerson = z.infer<typeof staffLinkRotaPersonSchema>;

export const staffLinkRotaShiftSchema = shiftSchema
  .pick({ id: true, staffMemberId: true, startsAt: true, endsAt: true, untilClose: true })
  .extend({ role: z.string().nullable() });

export type StaffLinkRotaShift = z.infer<typeof staffLinkRotaShiftSchema>;

export const staffLinkRotaSchema = z.object({
  status: rotaStatusSchema,
  staff: z.array(staffLinkRotaPersonSchema),
  shifts: z.array(staffLinkRotaShiftSchema),
  closedDates: z.array(z.string()),
  bankHolidays: z.array(bankHolidaySchema),
});

export type StaffLinkRota = z.infer<typeof staffLinkRotaSchema>;

const staffLinkDepartmentSchema = z.object({ id: z.uuid(), name: z.string() });

export const staffLinkPageSchema = z.object({
  firstName: z.string(),
  venueName: z.string(),
  timeZone: z.string(),
  showsDepartments: z.boolean(),
  today: z.string(),
  wholeRota: staffLinkRotaRefSchema
    .extend({ departmentName: z.string(), departments: z.array(staffLinkDepartmentSchema).default([]) })
    .nullable(),
  app: staffAppSchema,
  shifts: z.array(staffLinkShiftSchema),
  removedShifts: z.array(removedShiftSchema),
});

export type StaffLinkPage = z.infer<typeof staffLinkPageSchema>;

const coverReasonSchema = optionalText(DECLINE_REASON_MAX_LENGTH, validationMessage.declineReasonTooLong);

export const coverFormSchema = z.object({ reason: coverReasonSchema });

export const coverRequestBodySchema = z.discriminatedUnion('asking', [
  z.object({ asking: z.literal(true), reason: coverReasonSchema, shown: shiftTimesResponseSchema }),
  z.object({ asking: z.literal(false), shown: shiftTimesResponseSchema }),
]);

export type CoverRequestBody = z.output<typeof coverRequestBodySchema>;

export type CoverAnswer = { asking: true; reason: string | null } | { asking: false };

export const MAX_SHIFTS_CONFIRMED_AT_ONCE = 100;

const confirmedShiftSchema = z.object({ shiftId: z.uuid(), shown: shiftTimesResponseSchema });

export const confirmShownShiftsRequestSchema = z.object({
  shifts: z.array(confirmedShiftSchema).min(1).max(MAX_SHIFTS_CONFIRMED_AT_ONCE),
});

export type ConfirmShownShiftsRequest = z.output<typeof confirmShownShiftsRequestSchema>;

export const confirmedShiftsSchema = z.object({ confirmedShiftIds: z.array(z.uuid()) });

export function firstNameOf(name: string): string {
  return name.trim().split(/\s+/, 1)[0] ?? name;
}
