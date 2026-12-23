import type { Role } from '@rota-ready/shared';
import { ItemGroup } from '@/shadcn/components/ui/item';
import { roleRowId } from '../../role-row-id/role-row-id';
import { RolePhoneRow } from './role-phone-row/role-phone-row';

type RoleRowsProps = { label: string; roles: Role[]; rowIdPrefix: string; onOpen: (role: Role) => void };

export function RoleRows({ label, roles, rowIdPrefix, onOpen }: RoleRowsProps) {
  return (
    <ItemGroup aria-label={label} className="shrink-0 gap-0 divide-y border-y">
      {roles.map((role) => (
        <RolePhoneRow
          key={role.id}
          id={roleRowId({ prefix: rowIdPrefix, roleId: role.id })}
          role={role}
          onOpen={onOpen}
        />
      ))}
    </ItemGroup>
  );
}
