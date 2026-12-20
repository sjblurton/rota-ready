import { z } from 'zod';
import { departmentPathSchema } from '../venue/department.js';
import {
  openingHoursRequestSchema,
  openingPeriodsSchema,
  weekdaySchema,
  type Weekday,
} from '../venue/opening-hours.js';
import { wallClockTimeSchema } from '../time/wall-clock-time.js';
import { validationMessage } from '../system/validation.js';

export const SHIFT_NEED_HEADCOUNT_LIMIT = 20;

const headcountSchema = z
  .int(validationMessage.shiftNeedHeadcount)
  .min(1, validationMessage.shiftNeedHeadcount)
  .max(SHIFT_NEED_HEADCOUNT_LIMIT, validationMessage.shiftNeedHeadcount);

type RefineEndsAfterStartArguments = { startTime: string | null; endTime: string | null };

function refineEndsAfterStart({ startTime, endTime }: RefineEndsAfterStartArguments, context: z.RefinementCtx) {
  if (startTime !== null && startTime === endTime) {
    context.addIssue({ code: 'custom', path: ['endTime'], message: validationMessage.shiftEndsBeforeStart });
  }
}

const dayShiftNeedFields = {
  roleId: z.uuid(validationMessage.required),
  startTime: wallClockTimeSchema.nullable(),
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
    roleId: dayShiftNeedFields.roleId,
    startTime: z.string(),
    fromOpening: z.boolean(),
    endTime: z.string(),
    untilClose: z.boolean(),
    headcount: z.coerce.number<string | number>().pipe(headcountSchema),
  })
  .superRefine(({ startTime, fromOpening, endTime, untilClose }, context) => {
    const timesToCheck = [
      { path: 'startTime', time: startTime, followsHours: fromOpening },
      { path: 'endTime', time: endTime, followsHours: untilClose },
    ];
    for (const { path, time, followsHours } of timesToCheck) {
      if (followsHours) {
        continue;
      }
      const issues = wallClockTimeSchema.safeParse(time).error?.issues ?? [];
      for (const issue of issues) {
        context.addIssue({ code: 'custom', path: [path], message: issue.message });
      }
    }
  })
  .transform(({ roleId, startTime, fromOpening, endTime, untilClose, headcount }): DayShiftNeed => ({
    roleId,
    startTime: fromOpening ? null : startTime,
    endTime: untilClose ? null : endTime,
    headcount,
  }))
  .superRefine(refineEndsAfterStart);

export type ShiftNeedFieldValues = z.input<typeof shiftNeedFieldsSchema>;

export function shiftNeedFieldsOf({ roleId, startTime, endTime, headcount }: DayShiftNeed): ShiftNeedFieldValues {
  return {
    roleId,
    startTime: startTime ?? '',
    fromOpening: startTime === null,
    endTime: endTime ?? '',
    untilClose: endTime === null,
    headcount,
  };
}

export function newShiftNeedFieldValues(roleId: string): ShiftNeedFieldValues {
  return { roleId, startTime: '', fromOpening: false, endTime: '', untilClose: false, headcount: 1 };
}

export function shiftNeedFormSchema(weekday: Weekday) {
  return z
    .object({ shiftNeeds: z.tuple([shiftNeedFieldsSchema]) })
    .transform(({ shiftNeeds }): ShiftNeedRequest => ({ weekday, ...shiftNeeds[0] }));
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
    .transform(({ periods, shiftNeeds, copyTo }): UsualDayRequest => ({
      weekdays: [weekday, ...copyTo.filter((other) => other !== weekday)],
      periods,
      shiftNeeds,
    }));
}

export type UsualDayForm = z.input<ReturnType<typeof usualDayFormSchema>>;

export const shiftNeedSchema = z.object({
  id: z.uuid(),
  weekday: weekdaySchema,
  roleId: z.uuid(),
  startTime: z.string().nullable(),
  endTime: z.string().nullable(),
  headcount: z.int(),
});

export type ShiftNeed = z.infer<typeof shiftNeedSchema>;

export const shiftNeedListSchema = z.array(shiftNeedSchema);

export const shiftNeedPathSchema = departmentPathSchema.extend({ shiftNeedId: z.uuid() });
