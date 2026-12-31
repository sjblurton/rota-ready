import { z } from 'zod';

export const shiftResponseSchema = z.enum(['pending', 'confirmed']);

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
  coverRequest: coverRequestSchema.optional(),
  started: z.boolean(),
  changed: z.boolean(),
  added: z.literal(true).optional(),
  noCloseTime: z.boolean(),
  notFollowingClose: z.literal(true).optional(),
  drafted: z.literal(true).optional(),
});

export type Shift = z.infer<typeof shiftSchema>;

export const publishRequestSchema = z.object({
  seenShifts: z.array(shiftSchema.pick({ id: true, version: true })),
});

export type PublishRequest = z.infer<typeof publishRequestSchema>;

export type SeenShift = PublishRequest['seenShifts'][number];

export const shiftTimesResponseSchema = shiftSchema.pick({
  startsAt: true,
  endsAt: true,
  untilClose: true,
});

export type ShiftTimesResponse = z.infer<typeof shiftTimesResponseSchema>;
