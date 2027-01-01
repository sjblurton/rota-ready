import { z } from 'zod';
import { staffMemberPathSchema } from './staff-member.js';
import { wallClockTimeSchema } from '../time/wall-clock-time.js';
import { validationMessage } from '../system/validation.js';

export const UNAVAILABLE_DAYS = [
  'every_day',
  'monday_to_friday',
  'monday',
  'tuesday',
  'wednesday',
  'thursday',
  'friday',
  'saturday',
  'sunday',
] as const;

export const unavailableDaysSchema = z.enum(UNAVAILABLE_DAYS);

export const unavailableDays = unavailableDaysSchema.enum;

export type UnavailableDays = z.infer<typeof unavailableDaysSchema>;

export const UNAVAILABLE_TIMES = ['all_day', 'before', 'after', 'between'] as const;

export const unavailableTimeSchema = z.enum(UNAVAILABLE_TIMES);

export const unavailableTime = unavailableTimeSchema.enum;

export type UnavailableTime = z.infer<typeof unavailableTimeSchema>;

const MIDNIGHT = '00:00';

const startsAtNeeded: ReadonlySet<UnavailableTime> = new Set(['after', 'between']);
const endsAtNeeded: ReadonlySet<UnavailableTime> = new Set(['before', 'between']);

export function needsStartsAt(time: UnavailableTime): time is 'after' | 'between' {
  return startsAtNeeded.has(time);
}

export function needsEndsAt(time: UnavailableTime): time is 'before' | 'between' {
  return endsAtNeeded.has(time);
}

export const unavailableEveryWeekRequestSchema = z
  .object({
    days: unavailableDaysSchema
      .or(z.literal(''))
      .refine((days): days is UnavailableDays => days !== '', validationMessage.required),
    time: unavailableTimeSchema,
    startsAt: z.string().nullish(),
    endsAt: z.string().nullish(),
  })
  .superRefine(({ time, startsAt, endsAt }, context) => {
    const neededTimes = [
      { path: 'startsAt', value: startsAt, needed: needsStartsAt(time) },
      { path: 'endsAt', value: endsAt, needed: needsEndsAt(time) },
    ].filter(({ needed }) => needed);
    for (const { path, value } of neededTimes) {
      const issues = wallClockTimeSchema.safeParse(value ?? '').error?.issues ?? [];
      for (const issue of issues) {
        context.addIssue({ code: 'custom', path: [path], message: issue.message });
      }
    }
    if (time === 'before' && endsAt === MIDNIGHT) {
      context.addIssue({ code: 'custom', path: ['endsAt'], message: validationMessage.invalid });
    }
    if (time === 'after' && startsAt === MIDNIGHT) {
      context.addIssue({ code: 'custom', path: ['startsAt'], message: validationMessage.invalid });
    }
    if (time === 'between' && startsAt && endsAt && endsAt <= startsAt) {
      context.addIssue({ code: 'custom', path: ['endsAt'], message: validationMessage.unavailableEndsBeforeStart });
    }
  })
  .transform(({ days, time, startsAt = null, endsAt = null }) => ({
    days,
    time,
    startsAt: needsStartsAt(time) ? startsAt : null,
    endsAt: needsEndsAt(time) ? endsAt : null,
  }));

export type UnavailableEveryWeekForm = z.input<typeof unavailableEveryWeekRequestSchema>;

export type UnavailableEveryWeekRequest = z.output<typeof unavailableEveryWeekRequestSchema>;

export const unavailableEveryWeekSchema = z.object({
  id: z.uuid(),
  staffMemberId: z.uuid(),
  days: unavailableDaysSchema,
  startsAt: z.string().nullable(),
  endsAt: z.string().nullable(),
});

export type UnavailableEveryWeek = z.infer<typeof unavailableEveryWeekSchema>;

export const unavailableEveryWeekListSchema = z.array(unavailableEveryWeekSchema);

export function unavailableTimeOf({
  startsAt,
  endsAt,
}: Pick<UnavailableEveryWeek, 'startsAt' | 'endsAt'>): UnavailableTime {
  if (startsAt && endsAt) {
    return 'between';
  }
  if (startsAt) {
    return 'after';
  }
  if (endsAt) {
    return 'before';
  }
  return 'all_day';
}

export function byDaysThenTimes(a: UnavailableEveryWeek, b: UnavailableEveryWeek): number {
  return (
    UNAVAILABLE_DAYS.indexOf(a.days) - UNAVAILABLE_DAYS.indexOf(b.days) ||
    (a.startsAt ?? '').localeCompare(b.startsAt ?? '') ||
    (a.endsAt ?? '24:00').localeCompare(b.endsAt ?? '24:00')
  );
}

export const unavailableEveryWeekPathSchema = staffMemberPathSchema.extend({ unavailableEveryWeekId: z.uuid() });
