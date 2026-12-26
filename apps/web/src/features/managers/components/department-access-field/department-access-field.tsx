import {
  accessChoiceOf,
  departmentAccessChoice,
  departmentAccessChoiceSchema,
  type Department,
  type Manager,
} from '@rota-ready/shared';
import { useId } from 'react';
import { useTranslation } from 'react-i18next';
import { NativeSelect } from '@/components/native-select/native-select';
import { NativeSelectOption } from '@/shadcn/components/ui/native-select';
import { useSetManagerAccess } from '@/features/managers/queries/manager-mutations/manager-mutations';

type DepartmentAccessFieldProps = {
  venueId: string;
  manager: Manager;
  department: Department;
  labelledBy: string | null;
  layout?: keyof typeof layouts;
};

const layouts = {
  beside: { field: 'flex-row flex-wrap items-center justify-between', label: 'text-sm', select: 'fit' },
  stacked: { field: 'flex-col', label: 'text-[0.9375rem] font-semibold', select: 'full-tall' },
} as const;

export function DepartmentAccessField({
  venueId,
  manager,
  department,
  labelledBy,
  layout = 'beside',
}: DepartmentAccessFieldProps) {
  const { t } = useTranslation();
  const id = useId();
  const looks = layouts[layout];
  const accessMutation = useSetManagerAccess({ venueId, managerId: manager.id, departmentId: department.id });
  const label = labelledBy ?? t('managers.access.single');
  const choices = [
    [departmentAccessChoice.none, t('managers.access.none')],
    [departmentAccessChoice.view, t('managers.access.view')],
    [departmentAccessChoice.edit, t('managers.access.edit')],
  ] as const;

  return (
    <div className={`flex gap-2 ${looks.field}`}>
      <label htmlFor={id} className={`break-words ${looks.label}`}>
        {label}
      </label>
      <NativeSelect
        id={id}
        look={looks.select}
        value={accessMutation.isPending ? accessMutation.variables.level : accessChoiceOf(manager, department.id)}
        onChange={(event) => accessMutation.mutate({ level: departmentAccessChoiceSchema.parse(event.target.value) })}
      >
        {choices.map(([value, text]) => (
          <NativeSelectOption key={value} value={value}>
            {text}
          </NativeSelectOption>
        ))}
      </NativeSelect>
    </div>
  );
}
