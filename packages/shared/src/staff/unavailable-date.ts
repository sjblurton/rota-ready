import { z } from 'zod';
import { staffMemberPathSchema } from './staff-member.js';
import { optionalText, validationMessage } from '../system/validation.js';
import { isLocalDate } from '../time/week.js';

export const UNAVAILABLE_DATE_NOTE_MAX_LENGTH = 100;

const firstDateSchema = z
  .string()
  .min(1, { error: validationMessage.required, abort: true })
  .refine(isLocalDate, validationMessage.invalid);

const optionalLastDateSchema = z
  .string()
  .nullish()
  .transform((lastDate) => lastDate || null)
  .refine((lastDate) => lastDate === null || isLocalDate(lastDate), validationMessage.invalid);

export const unavailableDateRequestSchema = z
  .object({
    firstDate: firstDateSchema,
    lastDate: optionalLastDateSchema,
    note: optionalText(UNAVAILABLE_DATE_NOTE_MAX_LENGTH, validationMessage.unavailableDateNoteTooLong),
  })
  .transform(({ firstDate, lastDate, note }) => ({ firstDate, lastDate: lastDate ?? firstDate, note }))
  .refine(({ firstDate, lastDate }) => lastDate >= firstDate, {
    path: ['lastDate'],
    error: validationMessage.unavailableLastDateBeforeFirst,
  });

export type UnavailableDateForm = z.input<typeof unavailableDateRequestSchema>;

export type UnavailableDateRequest = z.output<typeof unavailableDateRequestSchema>;

export const unavailableDateSchema = z.object({
  id: z.uuid(),
  staffMemberId: z.uuid(),
  firstDate: z.string(),
  lastDate: z.string(),
  note: z.string().nullable(),
});

export type UnavailableDate = z.infer<typeof unavailableDateSchema>;

export const unavailableDateListSchema = z.array(unavailableDateSchema);

export function byFirstDate(a: UnavailableDate, b: UnavailableDate): number {
  return a.firstDate.localeCompare(b.firstDate) || a.lastDate.localeCompare(b.lastDate);
}

export const unavailableDatePathSchema = staffMemberPathSchema.extend({ unavailableDateId: z.uuid() });
