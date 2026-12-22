import type { Department, Role } from '@rota-ready/shared';
import { MergeRoleForm } from '@/features/staff-members/components/merge-role-form/merge-role-form';
import { MoveRoleForm } from '@/features/staff-members/components/move-role-form/move-role-form';
import { RenameRoleForm } from '@/features/staff-members/components/rename-role-form/rename-role-form';
import { ArchiveRoleDialog } from './archive-role-dialog/archive-role-dialog';

type RolePhonePageProps = {
  venueId: string;
  role: Role;
  roles: Role[];
  departments: Department[];
  onDone: () => void;
};

export function RolePhonePage({ venueId, role, roles, departments, onDone }: RolePhonePageProps) {
  const sameDepartment = roles.filter((other) => other.id !== role.id && other.departmentId === role.departmentId);
  const otherDepartments = departments.filter((department) => department.id !== role.departmentId);

  return (
    <div className="flex flex-col gap-6 divide-y [&>*:not(:first-child)]:pt-6">
      <RenameRoleForm venueId={venueId} role={role} onDone={onDone} />
      {otherDepartments.length > 0 && (
        <MoveRoleForm
          venueId={venueId}
          role={role}
          others={otherDepartments}

          onDone={onDone}
        />
      )}
      {sameDepartment.length > 0 && (
        <MergeRoleForm venueId={venueId} role={role} others={sameDepartment} onDone={onDone} />
      )}
      <div>
        <ArchiveRoleDialog venueId={venueId} role={role} onDone={onDone} />
      </div>
    </div>
  );
}
