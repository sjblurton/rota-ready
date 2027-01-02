import { z } from 'zod';
import { validationMessage } from '../system/validation.js';
import { isLocalDate } from '../time/week.js';

export const bankHolidayAreaSchema = z.enum(['england_and_wales', 'scotland', 'northern_ireland'], {
  error: validationMessage.invalid,
});

export const bankHolidayArea = bankHolidayAreaSchema.enum;

export type BankHolidayArea = z.infer<typeof bankHolidayAreaSchema>;

export const bankHolidaySchema = z.object({
  date: z.string().refine(isLocalDate),
  title: z.string().min(1),
});

export type BankHoliday = z.infer<typeof bankHolidaySchema>;

export const bankHolidaysSchema = z.object({
  area: bankHolidayAreaSchema,
  upcoming: z.array(bankHolidaySchema),
  later: z.array(bankHolidaySchema),
});

export type BankHolidays = z.infer<typeof bankHolidaysSchema>;

export const bankHolidayAreaRequestSchema = z.object({
  area: bankHolidayAreaSchema,
});

export type BankHolidayAreaRequest = z.output<typeof bankHolidayAreaRequestSchema>;
