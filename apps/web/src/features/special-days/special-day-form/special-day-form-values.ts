import {
  departmentFormHours,
  departmentHours,
  specialDayHours,
  type BankHoliday,
  type Department,
  type SpecialDay,
  type SpecialDayForm,
  type SpecialDayRequest,
} from '@rota-ready/shared';

const blankPeriod = { opensAt: '', closesAt: '' };

export function withBankHoliday(request: SpecialDayRequest, bankHoliday: BankHoliday | null): SpecialDayRequest {
  const followsBankHoliday = request.repeatsEveryYear && bankHoliday?.date === request.date;
  return { ...request, followsBankHoliday };
}

type DepartmentFormValues = SpecialDayForm['departments'][number];

function departmentFormValues(
  { id }: Department,
  specialDay: SpecialDay | null,
): DepartmentFormValues {
  const choice = specialDay?.departments.find(({ departmentId }) => departmentId === id);
  if (choice?.hours === departmentHours.open) return { departmentId: id, hours: choice.hours, periods: choice.periods };
  return { departmentId: id, hours: choice?.hours ?? departmentFormHours.sameAsEveryDepartment, periods: [blankPeriod] };
}

function departmentsFormValues(departments: Department[], specialDay: SpecialDay | null): DepartmentFormValues[] {
  if (departments.length < 2) return [];
  return departments.map((department) => departmentFormValues(department, specialDay));
}

export function newSpecialDayFormValues(bankHoliday: BankHoliday | null, departments: Department[]): SpecialDayForm {
  const closed = {
    hours: specialDayHours.closed,
    periods: [blankPeriod],
    departments: departmentsFormValues(departments, null),
  };
  if (!bankHoliday) return { date: '', note: '', repeatsEveryYear: false, ...closed };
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
