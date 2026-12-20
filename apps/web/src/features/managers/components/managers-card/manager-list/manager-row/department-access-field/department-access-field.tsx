import {
  accessChoiceOf,
  departmentAccessChoice,
  departmentAccessChoiceSchema,
  type Department,
  type Manager,
} from '@rota-ready/shared';
import { useId } from 'react';
import { useTranslation } from 'react-i18next';
import { NativeSelect, NativeSelectOption } from '@/shadcn/components/ui/native-select';
import { useSetManagerAccess } from '@/features/managers/components/managers-card/manager-mutations/manager-mutations';

type DepartmentAccessFieldProps = {
  venueId: string;
  manager: Manager;
  department: Department;
  labelledBy: string | null;
};

export function DepartmentAccessField({ venueId, manager, department, labelledBy }: DepartmentAccessFieldProps) {
  const { t } = useTranslation();
  const id = useId();
  const accessMutation = useSetManagerAccess({ venueId, managerId: manager.id, departmentId: department.id });
  const label = labelledBy ?? t('managers.access.single');
  const choices = [
    [departmentAccessChoice.none, t('managers.access.none')],
    [departmentAccessChoice.view, t('managers.access.view')],
    [departmentAccessChoice.edit, t('managers.access.edit')],
  ] as const;

  return (
    <div className="flex flex-wrap items-center justify-between gap-2">
      <label htmlFor={id} className="text-sm break-words">
        {label}
      </label>
      <NativeSelect
        id={id}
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
