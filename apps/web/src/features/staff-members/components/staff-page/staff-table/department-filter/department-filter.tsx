import { useSuspenseQuery } from '@tanstack/react-query';
import { useId } from 'react';
import { useTranslation } from 'react-i18next';
import { Field } from '@/components/field/field';
import { FieldLabel } from '@/components/field-label/field-label';
import { NativeSelect } from '@/components/native-select/native-select';
import { NativeSelectOption } from '@/shadcn/components/ui/native-select';
import { departmentsQuery } from '@/features/departments/queries/department-queries/department-queries';

interface DepartmentFilterProps {
  venueId: string;
  departmentId: string;
  onChange: (departmentId: string) => void;
}

export function DepartmentFilter({ venueId, departmentId, onChange }: DepartmentFilterProps) {
  const { t } = useTranslation();
  const id = useId();
  const { data: departments } = useSuspenseQuery(departmentsQuery(venueId));

  return (
    <div className="max-lg:-mx-(--page-gutter) max-lg:px-3.5">
      <Field width="narrow-on-computer">
        <FieldLabel htmlFor={id}>{t('staff.filter.label')}</FieldLabel>
        <NativeSelect id={id} look="full" value={departmentId} onChange={(event) => onChange(event.target.value)}>
          <NativeSelectOption value="">{t('staff.filter.all')}</NativeSelectOption>
          {departments.map((department) => (
            <NativeSelectOption key={department.id} value={department.id}>
              {department.name}
            </NativeSelectOption>
          ))}
        </NativeSelect>
      </Field>
    </div>
  );
}
