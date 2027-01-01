import { minutesWorked, type RotaOtherDepartmentShift } from '@rota-ready/shared';

export function hoursByDepartment(shifts: RotaOtherDepartmentShift[], staffMemberId: string) {
  const theirs = shifts.filter((shift) => shift.staffMemberId === staffMemberId);
  return [...new Set(theirs.map(({ department }) => department))].map((department) => ({
    department,
    minutes: minutesWorked(
      theirs
        .filter((shift) => shift.department === department)
        .map(({ startsAt, endsAt }) => ({ startsAt: new Date(startsAt), endsAt: new Date(endsAt) })),
    ),
  }));
}
