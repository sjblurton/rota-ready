import { z } from 'zod';
import { departmentPathSchema } from '../venue/department.js';
import { wallClockTimeSchema } from '../time/wall-clock-time.js';

export const RECENT_TIMES_OFFERED = 2;

export const departmentStaffMemberPathSchema = departmentPathSchema.extend({ staffMemberId: z.uuid() });

const setTimesSchema = z.object({ startTime: wallClockTimeSchema, endTime: wallClockTimeSchema });

export const recentShiftTimesSchema = z.object({
  own: z.boolean(),
  times: z.array(setTimesSchema).max(RECENT_TIMES_OFFERED),
  closingStartTime: wallClockTimeSchema.nullable(),
});

export type RecentShiftTimes = z.infer<typeof recentShiftTimesSchema>;
