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
  { startTime, endTime }: { startTime: string; endTime: string | null },
  context: z.RefinementCtx,
) {
  if (startTime === endTime) {
    context.addIssue({ code: 'custom', path: ['endTime'], message: validationMessage.shiftEndsBeforeStart });
  }
}

export const shiftNeedRequestSchema = z
  .object({
    weekday: weekdaySchema,
    roleId: z.uuid(validationMessage.required),
    startTime: wallClockTimeSchema,
    endTime: wallClockTimeSchema.nullable(),
    headcount: headcountSchema,
  })
  .superRefine(refineEndsAfterStart);

export type ShiftNeedRequest = z.output<typeof shiftNeedRequestSchema>;

export function shiftNeedFormSchema(weekday: Weekday) {
  return z
    .object({
      roleId: z.uuid(validationMessage.required),
      startTime: wallClockTimeSchema,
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
      ({ roleId, startTime, endTime, untilClose, headcount }): ShiftNeedRequest => ({
        weekday,
        roleId,
        startTime,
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
  startTime: z.string(),
  endTime: z.string().nullable(),
  headcount: z.int(),
});

export type ShiftNeed = z.infer<typeof shiftNeedSchema>;

export const shiftNeedListSchema = z.array(shiftNeedSchema);
