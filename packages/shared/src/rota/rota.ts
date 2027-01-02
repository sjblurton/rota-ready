import { z } from 'zod';
import { bankHolidaySchema } from '../venue/bank-holiday.js';
import { shownPeriodsSchema } from '../venue/special-day.js';
import { departmentPathSchema } from '../venue/department.js';
import { venuePathSchema } from '../venue/venue.js';
import { isWeekStart } from '../time/week.js';
import { validationMessage } from '../system/validation.js';
import { maximumHoursWarningSchema, staffMemberWeekHoursSchema } from './maximum-hours.js';
import { restWarningSchema } from './rest.js';
import { unavailableWarningSchema, weekUnavailableSchema } from '../staff/unavailable-clash.js';
import { otherDepartmentShiftSchema } from '../system/api-error.js';
import { departmentClosesSchema } from './department-closes.js';
import { shiftSchema } from './shift.js';

const weekStartSchema = z.string().refine(isWeekStart);

export const weekPathSchema = venuePathSchema.extend({ weekStart: weekStartSchema });

export const departmentWeekPathSchema = departmentPathSchema.extend({ weekStart: weekStartSchema });

export const departmentWeekShiftPathSchema = departmentWeekPathSchema.extend({ shiftId: z.uuid() });

export const departmentWeekRowPathSchema = departmentWeekPathSchema.extend({ staffMemberId: z.uuid() });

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

export type RotaStatus = z.infer<typeof rotaStatusSchema>;

export const rotaRowSchema = z.object({ staffMemberId: z.uuid(validationMessage.required) });

export type RotaRow = z.infer<typeof rotaRowSchema>;

export const newRotaRowSchema = rotaRowSchema.extend({ roleId: z.uuid(validationMessage.required).optional() });

export type NewRotaRow = z.infer<typeof newRotaRowSchema>;

export const rotaSpecialDaySchema = z.object({
  date: z.string(),
  name: z.string().nullable(),
  changedPeriods: shownPeriodsSchema,
});

export type RotaSpecialDay = z.infer<typeof rotaSpecialDaySchema>;

export const rotaOtherDepartmentShiftSchema = otherDepartmentShiftSchema.extend({ staffMemberId: z.uuid() });

export type RotaOtherDepartmentShift = z.infer<typeof rotaOtherDepartmentShiftSchema>;

export const rotaSchema = z.object({
  weekStart: z.string().refine(isWeekStart),
  status: rotaStatusSchema,
  rows: z.array(rotaRowSchema),
  shifts: z.array(shiftSchema),
  otherDepartmentShifts: z.array(rotaOtherDepartmentShiftSchema).default([]),
  removedShifts: z.array(rotaRemovedShiftSchema),
  closedDates: z.array(z.string()),
  bankHolidays: z.array(bankHolidaySchema),
  specialDays: z.array(rotaSpecialDaySchema).default([]),
  restWarnings: z.array(restWarningSchema),
  maximumHoursWarnings: z.array(maximumHoursWarningSchema),
  hours: z.array(staffMemberWeekHoursSchema).default([]),
  unavailableWarnings: z.array(unavailableWarningSchema),
  unavailable: weekUnavailableSchema,
  closes: z.array(departmentClosesSchema),
  hasEarlierShifts: z.boolean().optional(),
  archivedDepartment: z.string().optional(),
});

export type Rota = z.infer<typeof rotaSchema>;

export const rotaStatusesSchema = z.array(z.object({ departmentId: z.uuid(), status: rotaStatusSchema }));

export type RotaStatuses = z.infer<typeof rotaStatusesSchema>;

export const publishedWeekSchema = z.object({ hasPublishedWeek: z.boolean() });

export const copyLastWeekResultSchema = z.object({
  rota: rotaSchema,
  skippedShifts: z.number().int().nonnegative(),
});

export type CopyLastWeekResult = z.infer<typeof copyLastWeekResultSchema>;
