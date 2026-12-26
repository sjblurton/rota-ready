import { z } from 'zod';
import { shiftTimesResponseSchema } from './shift.js';

export const keptReasonSchema = z.enum(['shift_started', 'person_archived', 'shift_clash']);

export const keptReason = keptReasonSchema.enum;

export type KeptReason = z.infer<typeof keptReasonSchema>;

const namedShiftTimesSchema = shiftTimesResponseSchema.extend({ name: z.string() });

export type NamedShiftTimes = z.infer<typeof namedShiftTimesSchema>;

const unsentChangeSchema = z.object({
  shiftId: z.uuid(),
  current: namedShiftTimesSchema.nullable(),
  lastSent: namedShiftTimesSchema.nullable(),
  keptReason: keptReasonSchema.nullable(),
});

export type UnsentChange = z.infer<typeof unsentChangeSchema>;

const comingBackSchema = z.object({ staffMemberId: z.uuid(), name: z.string() });

export type ComingBack = z.infer<typeof comingBackSchema>;

export const discardPreviewSchema = z.object({
  seen: z.string(),
  changes: z.array(unsentChangeSchema),
  comingBack: z.array(comingBackSchema).default([]),
});

export type DiscardPreview = z.infer<typeof discardPreviewSchema>;

export const discardChangesRequestSchema = z.object({ seen: z.string().min(1).max(100) });

export type DiscardChangesRequest = z.infer<typeof discardChangesRequestSchema>;
