import { z } from 'zod';
import { notifiedBy } from '../venue/plan.js';
import { shiftTimesResponseSchema } from './shift.js';

export const shiftUpdateKindSchema = z.enum(['added', 'changed', 'removed']);

export const shiftUpdateKind = shiftUpdateKindSchema.enum;

export const shiftUpdateSchema = z.discriminatedUnion('kind', [
  shiftTimesResponseSchema.extend({ kind: z.literal(shiftUpdateKind.added) }),
  shiftTimesResponseSchema.extend({ kind: z.literal(shiftUpdateKind.removed) }),
  shiftTimesResponseSchema.extend({
    kind: z.literal(shiftUpdateKind.changed),
    previous: shiftTimesResponseSchema,
  }),
]);

export type ShiftUpdate = z.infer<typeof shiftUpdateSchema>;

export const emailStatusSchema = z.enum(['sent', 'no_email', 'failed']);

export const emailStatus = emailStatusSchema.enum;

export type EmailStatus = z.infer<typeof emailStatusSchema>;

const staffLinkEmailSchema = z.object({
  staffMemberId: z.uuid(),
  name: z.string(),
  status: emailStatusSchema,
  phone: z.string().nullable().optional(),
  staffLinkToken: z.string().nullable(),
});

export type StaffLinkEmail = z.infer<typeof staffLinkEmailSchema>;

const staffLinkEmailWithUpdatesSchema = staffLinkEmailSchema.extend({ updates: z.array(shiftUpdateSchema) });

export type StaffLinkEmailWithUpdates = z.infer<typeof staffLinkEmailWithUpdatesSchema>;

const staffMemberToNotifySchema = z.object({
  staffMemberId: z.uuid(),
  name: z.string(),
  phone: z.string().nullable().optional(),
  staffLinkToken: z.string(),
});

export type StaffMemberToNotify = z.infer<typeof staffMemberToNotifySchema>;

const staffMemberToUpdateSchema = staffMemberToNotifySchema.extend({
  updates: z.array(shiftUpdateSchema),
});

export type StaffMemberToUpdate = z.infer<typeof staffMemberToUpdateSchema>;

const rotaReadyNotifiedResultSchema = z.object({
  notifiedBy: z.literal(notifiedBy.rota_ready),
  emails: z.array(staffLinkEmailSchema),
});

export const publishResultSchema = z.discriminatedUnion('notifiedBy', [
  z.object({
    notifiedBy: z.literal(notifiedBy.owner),
    staffMembers: z.array(staffMemberToNotifySchema),
  }),
  rotaReadyNotifiedResultSchema,
]);

export type PublishResult = z.infer<typeof publishResultSchema>;

export const sendUpdatesResultSchema = z.discriminatedUnion('notifiedBy', [
  z.object({
    notifiedBy: z.literal(notifiedBy.owner),
    staffMembers: z.array(staffMemberToUpdateSchema),
  }),
  z.object({
    notifiedBy: z.literal(notifiedBy.rota_ready),
    emails: z.array(staffLinkEmailWithUpdatesSchema),
  }),
]);

export type SendUpdatesResult = z.infer<typeof sendUpdatesResultSchema>;
