import { z } from 'zod';
import { isLocalDate, isWeekStart } from '../time/week.js';

export const weekendDayStateSchema = z.enum(['worked', 'planned', 'off', 'unavailable', 'not_on_rota']);

export const weekendDayState = weekendDayStateSchema.enum;

export type WeekendDayState = z.infer<typeof weekendDayStateSchema>;

const countSchema = z.number().int().nonnegative();

export const comparedWeekSchema = z.object({
  weekStart: z.string().refine(isWeekStart),
  isDraft: z.boolean(),
});

export type ComparedWeek = z.infer<typeof comparedWeekSchema>;

export const comparedStaffMemberSchema = z.object({
  staffMemberId: z.uuid(),
  name: z.string(),
  workedMinutes: countSchema,
  lateShifts: countSchema,
  weekends: z.array(z.object({ saturday: weekendDayStateSchema, sunday: weekendDayStateSchema })),
  unavailableWeeks: countSchema,
  unavailableDays: countSchema,
  firstOnRota: z.string().refine(isLocalDate).nullable(),
  otherDepartments: z.array(z.string()),
});

export type ComparedStaffMember = z.infer<typeof comparedStaffMemberSchema>;

export const comparisonSchema = z.object({
  weeks: z.array(comparedWeekSchema),
  staff: z.array(comparedStaffMemberSchema),
});

export type Comparison = z.infer<typeof comparisonSchema>;
