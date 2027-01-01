import { departmentHours, type Department, type OpeningPeriod, type SpecialDay } from '@rota-ready/shared';

function samePeriods(a: OpeningPeriod[], b: OpeningPeriod[]): boolean {
  return (
    a.length === b.length &&
    a.every((period, index) => period.opensAt === b[index]?.opensAt && period.closesAt === b[index].closesAt)
  );
}

export function specialDayKeptPeriods(specialDay: SpecialDay, departments: Department[]): SpecialDay['periods'] | null {
  const choices = specialDay.departments.filter((choice) => departments.some(({ id }) => id === choice.departmentId));
  const isEveryDepartmentsHoursKept = departments.length === 0 || choices.length < departments.length;
  if (isEveryDepartmentsHoursKept) {
    return specialDay.periods;
  }
  if (choices.some((choice) => choice.hours === departmentHours.usual)) {
    return null;
  }
  const [first = [], ...others] = choices.map((choice) =>
    choice.hours === departmentHours.open ? choice.periods : [],
  );
  if (others.some((periods) => !samePeriods(periods, first))) {
    return null;
  }
  return first;
}
