import type { StaffLinkPage } from '@rota-ready/shared';
import { useTranslation } from 'react-i18next';
import { NativeSelect } from '@/components/native-select/native-select';
import { NativeSelectOption } from '@/shadcn/components/ui/native-select';

type Departments = NonNullable<StaffLinkPage['wholeRota']>['departments'];

interface WholeRotaDepartmentProps {
  departments: Departments;
  departmentId: string;
  departmentName: string;
  showsName: boolean;
  onChoose: (departmentId: string) => void;
}

export function WholeRotaDepartment({
  departments,
  departmentId,
  departmentName,
  showsName,
  onChoose,
}: WholeRotaDepartmentProps) {
  const { t } = useTranslation();

  if (departments.length > 1) {
    return (
      <div className="flex justify-center">
        <NativeSelect
          look="tall"
          aria-label={t('staffLink.wholeRota.department')}
          value={departmentId}
          onChange={(event) => onChoose(event.target.value)}
        >
          {departments.map(({ id, name }) => (
            <NativeSelectOption key={id} value={id}>
              {name}
            </NativeSelectOption>
          ))}
        </NativeSelect>
      </div>
    );
  }

  if (!showsName) {
    return null;
  }

  return <p className="text-center text-sm font-semibold">{departmentName}</p>;
}
