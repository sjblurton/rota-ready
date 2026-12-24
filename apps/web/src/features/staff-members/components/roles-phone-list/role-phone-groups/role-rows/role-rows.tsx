import type { Role } from '@rota-ready/shared';
import type { Ref } from 'react';
import { ItemGroup } from '@/components/item-group/item-group';
import { RolePhoneRow } from './role-phone-row/role-phone-row';

type RoleRowsProps = {
  label: string;
  roles: Role[];
  isUnderHeading?: boolean;
  countStaff: (roleId: string) => number | undefined;
  registerRow: (roleId: string) => Ref<HTMLButtonElement>;
  onOpen: (role: Role) => void;
};

export function RoleRows({ label, roles, isUnderHeading = false, countStaff, registerRow, onOpen }: RoleRowsProps) {
  return (
    <ItemGroup aria-label={label} layout={isUnderHeading ? 'page-rows' : 'top-page-rows'}>
      {roles.map((role) => (
        <RolePhoneRow
          key={role.id}
          ref={registerRow(role.id)}
          role={role}
          staffCount={countStaff(role.id)}
          onOpen={onOpen}
        />
      ))}
    </ItemGroup>
  );
}
