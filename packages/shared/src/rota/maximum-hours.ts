import { z } from 'zod';

const MINUTE_MS = 60_000;

interface WorkedTime {
  startsAt: Date;
  endsAt: Date;
}

export function minutesWorked(shifts: WorkedTime[]): number {
  return shifts.reduce(
    (total, { startsAt, endsAt }) => total + Math.round((endsAt.getTime() - startsAt.getTime()) / MINUTE_MS),
    0,
  );
}

export function maximumHoursBreach(
  maximumMinutes: number | null,
  shiftsInWeekOfOneStaffMember: WorkedTime[],
): { workedMinutes: number; maximumMinutes: number } | null {
  if (maximumMinutes === null) {
    return null;
  }
  const workedMinutes = minutesWorked(shiftsInWeekOfOneStaffMember);
  return workedMinutes > maximumMinutes ? { workedMinutes, maximumMinutes } : null;
}

const minutesSchema = z.number().int().nonnegative();

const otherDepartmentHoursSchema = z.object({ department: z.string(), minutes: minutesSchema });

export const maximumHoursWarningSchema = z.object({
  staffMemberId: z.uuid(),
  workedMinutes: minutesSchema,
  maximumMinutes: minutesSchema,
  otherDepartments: z.array(otherDepartmentHoursSchema),
});

export type MaximumHoursWarning = z.infer<typeof maximumHoursWarningSchema>;

export const staffMemberWeekHoursSchema = z.object({
  staffMemberId: z.uuid(),
  workedMinutes: minutesSchema,
  targetMinutes: minutesSchema.nullable(),
  maximumMinutes: minutesSchema.nullable(),
});

export type StaffMemberWeekHours = z.infer<typeof staffMemberWeekHoursSchema>;
