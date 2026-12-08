import { z } from 'zod';
import { apiErrorCodeSchema } from './api-error.js';
import { roleNameSchema } from './role.js';
import { shiftSchema, shiftTimesResponseSchema, wallClockTimeSchema } from './shift.js';
import { optionalText, validationMessage } from './validation.js';
import { isLocalDate } from './week.js';

export const DRAFT_INSTRUCTIONS_MAX_LENGTH = 1_000;

export const draftRequestSchema = z.object({
  instructions: optionalText(DRAFT_INSTRUCTIONS_MAX_LENGTH, validationMessage.instructionsTooLong),
  revise: z.boolean().default(false),
});

export const draftInstructionSchema = z.object({ id: z.uuid(), text: z.string() });

export type DraftInstruction = z.infer<typeof draftInstructionSchema>;

export const draftInstructionsSchema = z.array(draftInstructionSchema);

export type DraftRequest = z.output<typeof draftRequestSchema>;

export const draftShortfallSchema = shiftTimesResponseSchema.extend({
  date: z.string().refine(isLocalDate),
  role: z.string(),
  short: z.int().positive(),
});

export type DraftShortfall = z.infer<typeof draftShortfallSchema>;

export const draftEventNameSchema = z.enum(['shift', 'done', 'error']);

export const draftEventName = draftEventNameSchema.enum;

export const draftEventSchema = z.discriminatedUnion('event', [
  z.object({ event: z.literal(draftEventName.shift), data: shiftSchema }),
  z.object({ event: z.literal(draftEventName.done), data: z.object({ shortfalls: z.array(draftShortfallSchema) }) }),
  z.object({ event: z.literal(draftEventName.error), data: z.object({ code: apiErrorCodeSchema }) }),
]);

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
