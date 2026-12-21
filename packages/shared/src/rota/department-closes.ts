import { z } from 'zod';
import { WALL_CLOCK_TIME } from '../time/wall-clock-time.js';
import { isLocalDate } from '../time/week.js';
import { closedBy } from './shift-times.js';

const closedDaySchema = z.discriminatedUnion('closedBy', [
  z.object({ closedBy: z.literal(closedBy.specialDay) }),
  z.object({ closedBy: z.literal(closedBy.usualWeek), weekday: z.number().int().min(1).max(7) }),
]);

const dayClosesSchema = z.object({
  date: z.string().refine(isLocalDate),
  closedDay: closedDaySchema.nullable(),
  opensAt: z.array(z.string().regex(WALL_CLOCK_TIME)).optional(),
  closesAt: z.array(z.iso.datetime()),
});

export const departmentClosesSchema = z.object({
  departmentId: z.uuid(),
  closeDownMinutes: z.number().int().nonnegative(),
  days: z.array(dayClosesSchema),
});

export type DepartmentCloses = z.infer<typeof departmentClosesSchema>;
