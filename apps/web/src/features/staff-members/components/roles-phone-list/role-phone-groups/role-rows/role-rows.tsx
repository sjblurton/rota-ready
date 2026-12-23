import type { Role } from '@rota-ready/shared';
import type { Ref } from 'react';
import { ItemGroup } from '@/shadcn/components/ui/item';
import { RolePhoneRow } from './role-phone-row/role-phone-row';

type RoleRowsProps = {
  label: string;
  roles: Role[];
  registerRow: (roleId: string) => Ref<HTMLButtonElement>;
  onOpen: (role: Role) => void;
};

export function RoleRows({ label, roles, registerRow, onOpen }: RoleRowsProps) {
  return (
    <ItemGroup aria-label={label} className="shrink-0 gap-0 divide-y border-y">
      {roles.map((role) => (
        <RolePhoneRow key={role.id} ref={registerRow(role.id)} role={role} onOpen={onOpen} />
      ))}
    </ItemGroup>
  );
}
