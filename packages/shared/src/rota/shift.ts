import { z } from 'zod';

export const shiftResponseSchema = z.enum(['pending', 'confirmed', 'declined']);

export const shiftResponse = shiftResponseSchema.enum;

export type ShiftResponse = z.infer<typeof shiftResponseSchema>;

export const coverRequestSchema = z.object({ reason: z.string().nullable() });

export const shiftSchema = z.object({
  id: z.uuid(),
  version: z.int().positive(),
  staffMemberId: z.uuid(),
  startsAt: z.iso.datetime(),
  endsAt: z.iso.datetime(),
  untilClose: z.boolean(),
  roleId: z.uuid(),
  role: z.string(),
  departmentId: z.uuid(),
  notes: z.string().nullable(),
  response: shiftResponseSchema,
  declineReason: z.string().nullable().optional(),
  coverRequest: coverRequestSchema.optional(),
  started: z.boolean(),
  changed: z.boolean(),
  noCloseTime: z.boolean(),
  notFollowingClose: z.literal(true).optional(),
  drafted: z.literal(true).optional(),
});

export type Shift = z.infer<typeof shiftSchema>;

export const shiftTimesResponseSchema = shiftSchema.pick({
  startsAt: true,
  endsAt: true,
  untilClose: true,
});

export type ShiftTimesResponse = z.infer<typeof shiftTimesResponseSchema>;
