import { z } from 'zod';
import { openingPeriodsSchema } from './opening-hours.js';
import { optionalText, validationMessage } from './validation.js';
import { isLocalDate } from './week.js';

export const SPECIAL_DAY_NOTE_MAX_LENGTH = 100;

const specialDayDateSchema = z
  .string()
  .min(1, { error: validationMessage.required, abort: true })
  .refine(isLocalDate, validationMessage.invalid);

const specialDayNoteSchema = optionalText(SPECIAL_DAY_NOTE_MAX_LENGTH, validationMessage.specialDayNoteTooLong);

export const specialDayHoursSchema = z.enum(['closed', 'open']);

export const specialDayHours = specialDayHoursSchema.enum;

export const specialDayRequestSchema = z.object({
  date: specialDayDateSchema,
  note: specialDayNoteSchema,
  periods: openingPeriodsSchema,
});

export type SpecialDayRequest = z.output<typeof specialDayRequestSchema>;

export const specialDayFormSchema = z
  .object({
    date: specialDayDateSchema,
    note: specialDayNoteSchema,
  })
  .and(
    z.discriminatedUnion('hours', [
      z.object({ hours: z.literal(specialDayHours.closed), periods: z.array(z.unknown()) }),
      z.object({
        hours: z.literal(specialDayHours.open),
        periods: openingPeriodsSchema.refine((periods) => periods.length > 0, {
          message: validationMessage.specialDayNeedsPeriod,
        }),
      }),
    ]),
  )
  .transform(
    (form): SpecialDayRequest => ({
      date: form.date,
      note: form.note,
      periods: form.hours === specialDayHours.open ? form.periods : [],
    }),
  );

export type SpecialDayForm = z.input<typeof specialDayFormSchema>;

export const specialDaySchema = z.object({
  id: z.uuid(),
  date: z.string(),
  note: z.string().nullable(),
  periods: z.array(z.object({ opensAt: z.string(), closesAt: z.string() })),
});

export type SpecialDay = z.infer<typeof specialDaySchema>;

export const specialDayListSchema = z.array(specialDaySchema);
