import { z } from 'zod';

const MAX_SHIFTS_CLEARED_AT_ONCE = 1000;

export const clearDraftedShiftsSchema = z.object({
  shiftIds: z.array(z.uuid()).min(1).max(MAX_SHIFTS_CLEARED_AT_ONCE),
});

export type ClearDraftedShifts = z.infer<typeof clearDraftedShiftsSchema>;

export const clearedDraftedShiftsSchema = z.object({ removedShiftIds: z.array(z.uuid()) });
