import { z } from 'zod';
import { seenShiftsRequestSchema } from './shift.js';

const MAX_SHIFTS_CLEARED_AT_ONCE = 1000;

export const clearDraftedShiftsSchema = z.object({
  shiftIds: z.array(z.uuid()).min(1).max(MAX_SHIFTS_CLEARED_AT_ONCE),
  seenShifts: seenShiftsRequestSchema.shape.seenShifts.optional(),
});

export const clearedDraftedShiftsSchema = z.object({ removedShiftIds: z.array(z.uuid()) });
