import { z } from 'zod';
import { wallClockTimeSchema } from './shift.js';
import { validationMessage } from './validation.js';

export const WEEKDAYS = [1, 2, 3, 4, 5, 6, 7] as const;
export const OPENING_PERIODS_PER_DAY_LIMIT = 4;

const MINUTES_PER_HOUR = 60;
const MINUTES_PER_DAY = 24 * MINUTES_PER_HOUR;

export const weekdaySchema = z.literal(WEEKDAYS);

export type Weekday = z.infer<typeof weekdaySchema>;

export function minutesSinceMidnight(time: string): number {
  const [hours = 0, minutes = 0] = time.split(':').map(Number);
  return hours * MINUTES_PER_HOUR + minutes;
}

export function openingPeriodMinutes({ opensAt, closesAt }: OpeningPeriod): {
  opens: number;
  closes: number;
} {
  const opens = minutesSinceMidnight(opensAt);
  const closesSameDay = minutesSinceMidnight(closesAt);
  return { opens, closes: closesSameDay > opens ? closesSameDay : closesSameDay + MINUTES_PER_DAY };
}

export function byOpeningTime(a: OpeningPeriod, b: OpeningPeriod): number {
  return minutesSinceMidnight(a.opensAt) - minutesSinceMidnight(b.opensAt);
}

export const openingPeriodSchema = z
  .object({ opensAt: wallClockTimeSchema, closesAt: wallClockTimeSchema })
  .refine(({ opensAt, closesAt }) => opensAt !== closesAt, {
    path: ['closesAt'],
    message: validationMessage.openingPeriodEmpty,
  });

export type OpeningPeriod = z.output<typeof openingPeriodSchema>;

export const openingPeriodsSchema = z
  .array(openingPeriodSchema)
  .max(OPENING_PERIODS_PER_DAY_LIMIT)
  .superRefine((periods, context) => {
    const inOrder = periods
      .map((period, index) => ({ index, ...openingPeriodMinutes(period) }))
      .sort((a, b) => a.opens - b.opens);
    inOrder.forEach((period, position) => {
      const earlier = inOrder[position - 1];
      if (earlier && period.opens < earlier.closes) {
        context.addIssue({
          code: 'custom',
          path: [period.index, 'opensAt'],
          message: validationMessage.openingPeriodsOverlap,
        });
      }
    });
  });

export const openingHoursRequestSchema = z.object({
  weekdays: z
    .array(weekdaySchema)
    .min(1)
    .refine((weekdays) => new Set(weekdays).size === weekdays.length),
  periods: openingPeriodsSchema,
});

export type OpeningHoursRequest = z.output<typeof openingHoursRequestSchema>;

export function openingHoursFormSchema(weekday: Weekday) {
  return z
    .object({
      periods: openingPeriodsSchema,
      copyTo: z.array(weekdaySchema),
    })
    .transform(({ periods, copyTo }) => ({
      weekdays: [weekday, ...copyTo.filter((other) => other !== weekday)],
      periods,
    }));
}

export const openingDaySchema = z.object({
  weekday: weekdaySchema,
  periods: z.array(z.object({ opensAt: z.string(), closesAt: z.string() })),
});

export type OpeningDay = z.infer<typeof openingDaySchema>;

export const openingHoursSchema = z.object({
  days: z.array(openingDaySchema).length(WEEKDAYS.length),
});

export type OpeningHours = z.infer<typeof openingHoursSchema>;
