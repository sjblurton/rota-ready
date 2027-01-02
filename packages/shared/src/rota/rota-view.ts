import { z } from 'zod';
import { bankHolidaySchema } from '../venue/bank-holiday.js';
import { rotaSpecialDaySchema, rotaStatusSchema } from './rota.js';
import { shiftResponseSchema, shiftSchema } from './shift.js';
import { isWeekStart } from '../time/week.js';

export const viewedShiftSchema = shiftSchema
  .pick({
    id: true,
    staffMemberId: true,
    startsAt: true,
    endsAt: true,
    untilClose: true,
    started: true,
  })
  .extend({ role: z.string().nullable(), response: shiftResponseSchema, coverRequest: z.object({}).optional() });

export type ViewedShift = z.infer<typeof viewedShiftSchema>;

export const viewedStaffMemberSchema = z.object({ id: z.uuid(), name: z.string() });

export type ViewedStaffMember = z.infer<typeof viewedStaffMemberSchema>;

export const rotaViewSchema = z.object({
  weekStart: z.string().refine(isWeekStart),
  status: rotaStatusSchema,
  staff: z.array(viewedStaffMemberSchema),
  shifts: z.array(viewedShiftSchema),
  closedDates: z.array(z.string()),
  bankHolidays: z.array(bankHolidaySchema),
  specialDays: z.array(rotaSpecialDaySchema).optional(),
  archivedDepartment: z.string().optional(),
});

export type RotaView = z.infer<typeof rotaViewSchema>;
