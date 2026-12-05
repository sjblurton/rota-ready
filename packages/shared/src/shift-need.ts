import { z } from 'zod';
import { openingHoursRequestSchema, openingPeriodsSchema, weekdaySchema, type Weekday } from './opening-hours.js';
import { wallClockTimeSchema } from './shift.js';
import { validationMessage } from './validation.js';

export const SHIFT_NEED_HEADCOUNT_LIMIT = 20;

const headcountSchema = z
  .int(validationMessage.shiftNeedHeadcount)
  .min(1, validationMessage.shiftNeedHeadcount)
  .max(SHIFT_NEED_HEADCOUNT_LIMIT, validationMessage.shiftNeedHeadcount);

function refineEndsAfterStart(
  { startTime, endTime }: { startTime: string; endTime: string | null },
  context: z.RefinementCtx,
) {
  if (startTime === endTime) {
    context.addIssue({ code: 'custom', path: ['endTime'], message: validationMessage.shiftEndsBeforeStart });
  }
}

const dayShiftNeedFields = {
  roleId: z.uuid(validationMessage.required),
  startTime: wallClockTimeSchema,
  endTime: wallClockTimeSchema.nullable(),
  headcount: headcountSchema,
};

export const shiftNeedRequestSchema = z
  .object({ weekday: weekdaySchema, ...dayShiftNeedFields })
  .superRefine(refineEndsAfterStart);

export type ShiftNeedRequest = z.output<typeof shiftNeedRequestSchema>;

const dayShiftNeedSchema = z.object(dayShiftNeedFields).superRefine(refineEndsAfterStart);

export type DayShiftNeed = z.output<typeof dayShiftNeedSchema>;

const shiftNeedFieldsSchema = z
  .object({
    ...dayShiftNeedFields,
    endTime: z.string(),
    untilClose: z.boolean(),
    headcount: z.coerce.number<string | number>().pipe(headcountSchema),
  })
  .superRefine(({ endTime, untilClose }, context) => {
    if (untilClose) return;
    for (const issue of wallClockTimeSchema.safeParse(endTime).error?.issues ?? []) {
      context.addIssue({ code: 'custom', path: ['endTime'], message: issue.message });
    }
  })
  .transform(
    ({ roleId, startTime, endTime, untilClose, headcount }): DayShiftNeed => ({
      roleId,
      startTime,
      endTime: untilClose ? null : endTime,
      headcount,
    }),
  )
  .superRefine(refineEndsAfterStart);

export type ShiftNeedFieldValues = z.input<typeof shiftNeedFieldsSchema>;

export function shiftNeedFieldsOf({ roleId, startTime, endTime, headcount }: DayShiftNeed): ShiftNeedFieldValues {
  return { roleId, startTime, endTime: endTime ?? '', untilClose: endTime === null, headcount };
}

export function newShiftNeedFieldValues(roleId: string): ShiftNeedFieldValues {
  return { roleId, startTime: '', endTime: '', untilClose: false, headcount: 1 };
}

export function shiftNeedFormSchema(weekday: Weekday) {
  return z
    .object({ shiftNeed: shiftNeedFieldsSchema })
    .transform(({ shiftNeed }): ShiftNeedRequest => ({ weekday, ...shiftNeed }));
}

export type ShiftNeedForm = z.input<ReturnType<typeof shiftNeedFormSchema>>;

export const usualDayRequestSchema = openingHoursRequestSchema.extend({
  shiftNeeds: z.array(dayShiftNeedSchema).optional(),
});

export type UsualDayRequest = z.output<typeof usualDayRequestSchema>;

export function usualDayFormSchema(weekday: Weekday) {
  return z
    .object({
      periods: openingPeriodsSchema,
      shiftNeeds: z.array(shiftNeedFieldsSchema),
      copyTo: z.array(weekdaySchema),
    })
    .transform(
      ({ periods, shiftNeeds, copyTo }): UsualDayRequest => ({
        weekdays: [weekday, ...copyTo.filter((other) => other !== weekday)],
        periods,
        shiftNeeds,
      }),
    );
}

export type UsualDayForm = z.input<ReturnType<typeof usualDayFormSchema>>;

export const shiftNeedSchema = z.object({
  id: z.uuid(),
  weekday: weekdaySchema,
  roleId: z.uuid(),
  startTime: z.string(),
  endTime: z.string().nullable(),
  headcount: z.int(),
});

export type ShiftNeed = z.infer<typeof shiftNeedSchema>;

export const shiftNeedListSchema = z.array(shiftNeedSchema);
