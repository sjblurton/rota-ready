import type { Role } from '@rota-ready/shared';
import type { Ref } from 'react';
import { useTranslation } from 'react-i18next';
import { Item } from '@/components/item/item';
import { PageRowButton } from '@/components/page-row-button/page-row-button';

type RolePhoneRowProps = {
  ref: Ref<HTMLButtonElement>;
  role: Role;
  staffCount: number | undefined;
  onOpen: (role: Role) => void;
};

export function RolePhoneRow({ ref, role, staffCount, onOpen }: RolePhoneRowProps) {
  const { t } = useTranslation();

  return (
    <Item role="listitem" layout="page-row">
      <PageRowButton
        ref={ref}
        heading={role.name}
        summary={staffCount === undefined ? null : t('roles.onPhone.staffCount', { count: staffCount })}
        onClick={() => onOpen(role)}
      />
    </Item>
  );
}
