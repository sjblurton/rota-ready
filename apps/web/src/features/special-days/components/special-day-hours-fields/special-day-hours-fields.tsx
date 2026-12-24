import { specialDayHours, type Department, type SpecialDayForm } from '@rota-ready/shared';
import { useFormContext, useWatch } from 'react-hook-form';
import { FieldError } from '@/components/field-error/field-error';
import { OpeningPeriodsFields } from '@/features/opening-hours/components/opening-periods-fields/opening-periods-fields';
import { usePhoneLayout } from '@/lib/phone-layout/phone-layout';
import { DepartmentsHoursFields } from './departments-hours-fields/departments-hours-fields';
import { SpecialDayHoursField } from './special-day-hours-field/special-day-hours-field';

type SpecialDayHoursFieldsProps = { venueId: string; departments: Department[] };

export function SpecialDayHoursFields({ venueId, departments }: SpecialDayHoursFieldsProps) {
  const { control, formState } = useFormContext<SpecialDayForm>();
  const { errors } = formState;
  const hours = useWatch({ control, name: 'hours' });
  const hasSeveralDepartments = departments.length > 1;
  const periodsLook = usePhoneLayout() ? 'card' : 'compact';

  return (
    <>
      <SpecialDayHoursField forEveryDepartment={hasSeveralDepartments} />
      {hours === specialDayHours.open && (
        <div className="flex flex-col gap-4">
          <OpeningPeriodsFields look={periodsLook} />
          <FieldError errors={[errors.periods?.root ?? errors.periods]} />
        </div>
      )}
      {hasSeveralDepartments && <DepartmentsHoursFields venueId={venueId} departments={departments} />}
    </>
  );
}
