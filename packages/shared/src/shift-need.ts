import { z } from 'zod';
import { weekdaySchema, type Weekday } from './opening-hours.js';
import { wallClockTimeSchema } from './shift.js';
import { validationMessage } from './validation.js';

export const SHIFT_NEED_HEADCOUNT_LIMIT = 20;

const headcountSchema = z
  .int(validationMessage.shiftNeedHeadcount)
  .min(1, validationMessage.shiftNeedHeadcount)
  .max(SHIFT_NEED_HEADCOUNT_LIMIT, validationMessage.shiftNeedHeadcount);

function refineEndsAfterStart(
  { startTime, endTime }: { startTime: string | null; endTime: string | null },
  context: z.RefinementCtx,
) {
  if (startTime !== null && startTime === endTime) {
    context.addIssue({ code: 'custom', path: ['endTime'], message: validationMessage.shiftEndsBeforeStart });
  }
}

export const shiftNeedRequestSchema = z
  .object({
    weekday: weekdaySchema,
    roleId: z.uuid(validationMessage.required),
    startTime: wallClockTimeSchema.nullable(),
    endTime: wallClockTimeSchema.nullable(),
    headcount: headcountSchema,
  })
  .superRefine(refineEndsAfterStart);

export type ShiftNeedRequest = z.output<typeof shiftNeedRequestSchema>;

export function shiftNeedFormSchema(weekday: Weekday) {
  return z
    .object({
      roleId: z.uuid(validationMessage.required),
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
      for (const { path, time } of timesToCheck.filter(({ followsHours }) => !followsHours)) {
        for (const issue of wallClockTimeSchema.safeParse(time).error?.issues ?? []) {
          context.addIssue({ code: 'custom', path: [path], message: issue.message });
        }
      }
    })
    .transform(
      ({ roleId, startTime, fromOpening, endTime, untilClose, headcount }): ShiftNeedRequest => ({
        weekday,
        roleId,
        startTime: fromOpening ? null : startTime,
        endTime: untilClose ? null : endTime,
        headcount,
      }),
    )
    .superRefine(refineEndsAfterStart);
}

export type ShiftNeedForm = z.input<ReturnType<typeof shiftNeedFormSchema>>;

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
