import type { Department, Role } from '@rota-ready/shared';
import { useTranslation } from 'react-i18next';
import { Button } from '@/shadcn/components/ui/button';
import type { RoleEdit } from '../role-edit';
import { ArchiveRoleConfirmation } from './archive-role-confirmation/archive-role-confirmation';
import { MergeRoleForm } from '@/features/staff-members/components/merge-role-form/merge-role-form';
import { MoveRoleForm } from '@/features/staff-members/components/move-role-form/move-role-form';
import { RenameRoleForm } from '@/features/staff-members/components/rename-role-form/rename-role-form';

type RoleRowProps = {
  venueId: string;
  role: Role;
  roles: Role[];
  departments: Department[];
  action: RoleEdit['action'] | null;
  onEdit: (action: RoleEdit['action']) => void;
  onDone: () => void;
};

export function RoleRow({ venueId, role, roles, departments, action, onEdit, onDone }: RoleRowProps) {
  const { t } = useTranslation();

  if (action === 'rename') {
    return <RenameRoleForm venueId={venueId} role={role} layout="row" onDone={onDone} />;
  }
  if (action === 'merge') {
    return (
      <MergeRoleForm
        venueId={venueId}
        role={role}
        layout="row"
        others={roles.filter((other) => other.id !== role.id && other.departmentId === role.departmentId)}
        onDone={onDone}
      />
    );
  }
  if (action === 'move') {
    return (
      <MoveRoleForm
        venueId={venueId}
        role={role}
        layout="row"
        others={departments.filter((department) => department.id !== role.departmentId)}
        onDone={onDone}
      />
    );
  }
  if (action === 'archive') {
    return <ArchiveRoleConfirmation venueId={venueId} role={role} onDone={onDone} />;
  }

  return (
    <div className="flex flex-wrap items-center justify-between gap-2">
      <span className="font-medium break-words">{role.name}</span>
      <span className="flex gap-1">
        <Button
          type="button"
          size="sm"
          variant="ghost"
          aria-label={t('roles.manage.renameLabel', { name: role.name })}
          onClick={() => onEdit('rename')}
        >
          {t('roles.manage.rename')}
        </Button>
        <Button
          type="button"
          size="sm"
          variant="ghost"
          disabled={roles.every((other) => other.id === role.id || other.departmentId !== role.departmentId)}
          aria-label={t('roles.manage.mergeLabel', { name: role.name })}
          onClick={() => onEdit('merge')}
        >
          {t('roles.manage.merge')}
        </Button>
        {departments.length > 1 && (
          <Button
            type="button"
            size="sm"
            variant="ghost"
            aria-label={t('roles.manage.moveLabel', { name: role.name })}
            onClick={() => onEdit('move')}
          >
            {t('roles.manage.move')}
          </Button>
        )}
        <Button
          type="button"
          size="sm"
          variant="ghost"
          aria-label={t('roles.manage.archiveLabel', { name: role.name })}
          onClick={() => onEdit('archive')}
        >
          {t('roles.manage.archive')}
        </Button>
      </span>
    </div>
  );
}
