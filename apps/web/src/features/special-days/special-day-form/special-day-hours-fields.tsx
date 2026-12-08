import { specialDayHours, type Department, type SpecialDayForm } from '@rota-ready/shared';
import { useFormContext, useWatch } from 'react-hook-form';
import { FieldError } from '@/components/ui/field';
import { OpeningPeriodsFields } from '@/features/opening-hours/opening-periods-fields';
import { DepartmentsHoursFields } from '@/features/special-days/special-day-form/special-day-hours-fields/departments-hours-fields';
import { SpecialDayHoursField } from '@/features/special-days/special-day-form/special-day-hours-fields/special-day-hours-field';

export function SpecialDayHoursFields({ venueId, departments }: { venueId: string; departments: Department[] }) {
  const { control, formState } = useFormContext<SpecialDayForm>();
  const { errors } = formState;
  const hours = useWatch({ control, name: 'hours' });
  const hasSeveralDepartments = departments.length > 1;

  return (
    <>
      <SpecialDayHoursField forEveryDepartment={hasSeveralDepartments} />
      {hours === specialDayHours.open && (
        <div className="flex flex-col gap-4">
          <OpeningPeriodsFields />
          <FieldError errors={[errors.periods?.root ?? errors.periods]} />
        </div>
      )}
      {hasSeveralDepartments && <DepartmentsHoursFields venueId={venueId} departments={departments} />}
    </>
  );
}
