import { z } from 'zod';
import { staffMemberPathSchema } from './staff-member.js';
import { isLocalDate } from '../time/week.js';

export const busyTimesPathSchema = staffMemberPathSchema.extend({
  date: z.string().refine(isLocalDate),
});

const busyShiftSchema = z.object({
  id: z.uuid(),
  startsAt: z.iso.datetime(),
  endsAt: z.iso.datetime(),
});

export const busyTimesSchema = z.object({ shifts: z.array(busyShiftSchema) });

export type BusyTimes = z.infer<typeof busyTimesSchema>;
