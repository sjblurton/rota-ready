import type { StaffMemberRoles } from '@rota-ready/shared';
import type { PartEdit } from '@/features/staff-members/components/staff-page/use-save-staff-member-part/use-save-staff-member-part';
import { usualRoleAfterTicking } from '../../usual-role-after-ticking/usual-role-after-ticking';

export function keepRoleTicks({ before, typed, theirs }: PartEdit<StaffMemberRoles>, activeRoleIds: string[]) {
  const ticked = typed.roleIds.filter((roleId) => !before.roleIds.includes(roleId));
  const unticked = new Set(before.roleIds.filter((roleId) => !typed.roleIds.includes(roleId)));
  const roleIds = [...new Set([...theirs.roleIds, ...ticked])].filter(
    (roleId) => !unticked.has(roleId) && activeRoleIds.includes(roleId),
  );
  const isOwnChoice = typed.usualRoleId !== before.usualRoleId && roleIds.includes(typed.usualRoleId);
  const usualRoleId = usualRoleAfterTicking(roleIds, isOwnChoice ? typed.usualRoleId : theirs.usualRoleId);
  return { roleIds, usualRoleId };
}
