import { z } from 'zod';
import { isLocalDate } from '../time/week.js';
import { comparedWeekSchema, weekendDayStateSchema } from '../rota/comparison.js';
import { departmentWeekPathSchema, weekPathSchema } from '../rota/rota.js';
import { staffMemberPathSchema } from './staff-member.js';

export const staffMemberWeekPathSchema = staffMemberPathSchema.extend({ weekStart: weekPathSchema.shape.weekStart });

export const dayWorkedStateSchema = z.enum(['worked', 'working', 'off', 'no_record']);

export const dayWorkedState = dayWorkedStateSchema.enum;

export type DayWorkedState = z.infer<typeof dayWorkedStateSchema>;

export const dayWorkedSchema = z.object({
  date: z.string().refine(isLocalDate),
  state: dayWorkedStateSchema,
});

export type DayWorked = z.infer<typeof dayWorkedSchema>;

export const weekendWorkedSchema = z.object({
  saturday: dayWorkedSchema,
  sunday: dayWorkedSchema,
});

export type WeekendWorked = z.infer<typeof weekendWorkedSchema>;

export const bigDayKindSchema = z.enum(['bank_holiday', 'christmas_eve', 'new_years_eve']);

export const bigDayKind = bigDayKindSchema.enum;

export type BigDayKind = z.infer<typeof bigDayKindSchema>;

export const bigDayWorkedSchema = z.object({
  kind: bigDayKindSchema,
  title: z.string().min(1).nullable(),
  date: z.string().refine(isLocalDate),
  inThisWeek: z.boolean(),
  lastTime: dayWorkedSchema,
});

export type BigDayWorked = z.infer<typeof bigDayWorkedSchema>;

export const daysWorkedSchema = z.object({
  weekends: z.array(weekendWorkedSchema),
  lastWeekendDays: z.object({ worked: z.number().int().min(0), recorded: z.number().int().min(0) }),
  bigDays: z.array(bigDayWorkedSchema),
});

export type DaysWorked = z.infer<typeof daysWorkedSchema>;

export const departmentStaffMemberWeekPathSchema = departmentWeekPathSchema.extend({ staffMemberId: z.uuid() });

export const personWeekendSchema = comparedWeekSchema.extend({
  saturday: weekendDayStateSchema,
  sunday: weekendDayStateSchema,
});

export const departmentDaysWorkedSchema = z.object({
  weekends: z.array(personWeekendSchema),
  bigDays: z.array(bigDayWorkedSchema),
});

export type DepartmentDaysWorked = z.infer<typeof departmentDaysWorkedSchema>;
