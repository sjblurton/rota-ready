import type { Department } from '@rota-ready/shared';
import { useTranslation } from 'react-i18next';
import { Item } from '@/components/item/item';
import { PageRowButton } from '@/components/page-row-button/page-row-button';

type DepartmentPhoneRowProps = {
  department: Department;
  roleCount: number;
  onOpen: (department: Department, row: HTMLElement) => void;
};

export function DepartmentPhoneRow({ department, roleCount, onOpen }: DepartmentPhoneRowProps) {
  const { t } = useTranslation();

  return (
    <Item role="listitem" layout="page-row">
      <PageRowButton
        heading={department.name}
        summary={t('settings.onPhone.roles', { count: roleCount })}
        onClick={(event) => onOpen(department, event.currentTarget)}
      />
    </Item>
  );
}
