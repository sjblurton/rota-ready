import { z } from 'zod';
import { apiErrorCodeSchema } from '../system/api-error.js';
import { roleNameSchema } from '../venue/role.js';
import { shiftSchema } from './shift.js';
import { receivedShiftSkipSchema, shiftSkipSchema } from './shift-rules.js';
import { wallClockTimeSchema } from '../time/wall-clock-time.js';
import { optionalText, validationMessage } from '../system/validation.js';
import { isLocalDate } from '../time/week.js';

export const DRAFT_INSTRUCTIONS_MAX_LENGTH = 1000;

export const draftRequestSchema = z.object({
  instructions: optionalText(DRAFT_INSTRUCTIONS_MAX_LENGTH, validationMessage.instructionsTooLong),
});

export type DraftRequest = z.output<typeof draftRequestSchema>;

export const draftBodySchema = draftRequestSchema.extend({ retry: z.boolean().optional() });

export type DraftBody = z.output<typeof draftBodySchema>;

export const draftAllowanceSchema = z.object({
  draftsLeft: z.number().int().nonnegative(),
  draftsPerMonth: z.number().int().positive(),
  needsCover: z.boolean(),
});

export type DraftAllowance = z.infer<typeof draftAllowanceSchema>;

export const draftEventNameSchema = z.enum(['shift', 'skipped', 'done', 'stopped_early', 'error']);

export const draftEventName = draftEventNameSchema.enum;

export const skippedShiftSchema = z.object({
  staffMember: z.string().nullable(),
  date: z.string().nullable(),
  start: z.string().nullable(),
  end: z.string().nullable(),
  role: z.string().nullable(),
  reasons: z.array(shiftSkipSchema).min(1),
});

export type SkippedShift = z.infer<typeof skippedShiftSchema>;

const unmetShiftNeedsSchema = z.number().int().nonnegative().nullable().default(null);
const doneDataSchema = z.object({ reply: z.string().nullable().default(null), unmetShiftNeeds: unmetShiftNeedsSchema });
const stoppedEarlyDataSchema = z.object({ unmetShiftNeeds: unmetShiftNeedsSchema });

export const receivedSkippedShiftSchema = skippedShiftSchema.extend({
  reasons: z.array(receivedShiftSkipSchema).min(1),
});

export type ReceivedSkippedShift = z.infer<typeof receivedSkippedShiftSchema>;

function draftEventsWith<Skipped extends z.ZodType>(skipped: Skipped) {
  return z.discriminatedUnion('event', [
    z.object({ event: z.literal(draftEventName.shift), data: shiftSchema }),
    z.object({ event: z.literal(draftEventName.skipped), data: skipped }),
    z.object({ event: z.literal(draftEventName.done), data: doneDataSchema }),
    z.object({ event: z.literal(draftEventName.stopped_early), data: stoppedEarlyDataSchema }),
    z.object({ event: z.literal(draftEventName.error), data: z.object({ code: apiErrorCodeSchema }) }),
  ]);
}

export const draftEventSchema = draftEventsWith(skippedShiftSchema);

export const receivedDraftEventSchema = draftEventsWith(receivedSkippedShiftSchema);

export type ReceivedDraftEvent = z.infer<typeof receivedDraftEventSchema>;

export type DraftEvent = z.infer<typeof draftEventSchema>;

export const UNTIL_CLOSE_END = 'close';

export const shiftProposalSchema = z.strictObject({
  staff_member: z.string().regex(/^s[1-9]\d*$/),
  date: z.string().refine(isLocalDate),
  start: wallClockTimeSchema,
  end: z.union([z.literal(UNTIL_CLOSE_END), wallClockTimeSchema]),
  role: roleNameSchema,
});

export type ShiftProposal = z.output<typeof shiftProposalSchema>;
