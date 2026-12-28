import {
  departmentFormHours,
  departmentHours,
  specialDayHours,
  type BankHoliday,
  type Department,
  type SpecialDay,
  type SpecialDayForm,
} from '@rota-ready/shared';

const blankPeriod = { opensAt: '', closesAt: '' };

type DepartmentFormValues = SpecialDayForm['departments'][number];

function departmentFormValues({ id }: Department, specialDay: SpecialDay | null): DepartmentFormValues {
  const choice = specialDay?.departments.find(({ departmentId }) => departmentId === id);
  if (choice?.hours === departmentHours.open) {
    return { departmentId: id, hours: choice.hours, periods: choice.periods };
  }
  return {
    departmentId: id,
    hours: choice?.hours ?? departmentFormHours.sameAsEveryDepartment,
    periods: [blankPeriod],
  };
}

function departmentsFormValues(departments: Department[], specialDay: SpecialDay | null): DepartmentFormValues[] {
  if (departments.length < 2) {
    return [];
  }
  return departments.map((department) => departmentFormValues(department, specialDay));
}

type NewSpecialDayFormValuesArguments = { date: string; bankHoliday: BankHoliday | null; departments: Department[] };

export function newSpecialDayFormValues({
  date,
  bankHoliday,
  departments,
}: NewSpecialDayFormValuesArguments): SpecialDayForm {
  const closed = {
    hours: specialDayHours.closed,
    periods: [blankPeriod],
    departments: departmentsFormValues(departments, null),
  };
  if (!bankHoliday) {
    return { date, note: '', repeatsEveryYear: false, ...closed };
  }
  return { date: bankHoliday.date, note: bankHoliday.title, repeatsEveryYear: true, ...closed };
}

export function specialDayFormValues(specialDay: SpecialDay, departments: Department[]): SpecialDayForm {
  const { date, note, periods, repeatsEveryYear } = specialDay;
  const details = {
    date,
    note: note ?? '',
    repeatsEveryYear,
    departments: departmentsFormValues(departments, specialDay),
  };
  return periods.length > 0
    ? { ...details, hours: specialDayHours.open, periods }
    : { ...details, hours: specialDayHours.closed, periods: [blankPeriod] };
}
