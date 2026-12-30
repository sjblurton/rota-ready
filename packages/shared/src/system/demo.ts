import { z } from 'zod';

export const demoStatus = z.enum(['preparing', 'failed', 'ready', 'timed']).enum;

export const demoTimingSchema = z.discriminatedUnion('status', [
  z.object({ status: z.literal(demoStatus.preparing) }),
  z.object({ status: z.literal(demoStatus.failed) }),
  z.object({ status: z.literal(demoStatus.timed), buildMs: z.int(), copyMs: z.int() }),
]);

export type DemoTiming = z.infer<typeof demoTimingSchema>;
