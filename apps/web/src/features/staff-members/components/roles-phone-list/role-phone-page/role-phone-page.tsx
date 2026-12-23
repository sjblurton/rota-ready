import type { Department, Role } from '@rota-ready/shared';
import { useId, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { DialogBody } from '@/components/dialog-body/dialog-body';
import { MergeRoleForm } from '@/features/staff-members/components/merge-role-form/merge-role-form';
import { MoveRoleForm } from '@/features/staff-members/components/move-role-form/move-role-form';
import { RenameRoleForm } from '@/features/staff-members/components/rename-role-form/rename-role-form';
import { useIsChangingRole } from '@/features/staff-members/queries/role-mutations/role-mutations';
import { Button } from '@/shadcn/components/ui/button';
import { DialogFooter } from '@/shadcn/components/ui/dialog';
import { ArchiveRoleDialog } from './archive-role-dialog/archive-role-dialog';

type RolePhonePageProps = {
  venueId: string;
  role: Role;
  roles: Role[];
  departments: Department[];
  onDone: () => void;
};

export function RolePhonePage({ venueId, role, roles, departments, onDone }: RolePhonePageProps) {
  const { t } = useTranslation();
  const renameFormId = useId();
  const moveFormId = useId();
  const isSaving = useIsChangingRole(role.id);
  const unsaved = useRef({ name: false, department: false, merge: false });
  const [stillToDo, setStillToDo] = useState<'name' | 'department' | 'merge' | null>(null);
  const sameDepartment = roles.filter((other) => other.id !== role.id && other.departmentId === role.departmentId);
  const otherDepartments = departments.filter((department) => department.id !== role.departmentId);
  const departmentName = departments.find((department) => department.id === role.departmentId)?.name;

  function noteUnsaved(part: 'name' | 'department' | 'merge', isUnsaved: boolean) {
    unsaved.current[part] = isUnsaved;
    setStillToDo(null);
  }

  function closeOrShowWhatIsLeft(left: 'name' | 'department' | 'merge' | null) {
    if (left === null) {
      onDone();
      return;
    }
    setStillToDo(left);
  }

  function renamed() {
    unsaved.current.name = false;
    const choice = unsaved.current.merge ? 'merge' : null;
    closeOrShowWhatIsLeft(unsaved.current.department ? 'department' : choice);
  }

  function moved() {
    unsaved.current.department = false;
    unsaved.current.merge = false;
    closeOrShowWhatIsLeft(unsaved.current.name ? 'name' : null);
  }

  return (
    <>
      <DialogBody>
        {stillToDo && (
          <p role="status" className="shrink-0 text-sm font-medium">
            {stillToDo === 'name' && t('roles.onPhone.movedNameUnsaved', { department: departmentName })}
            {stillToDo === 'department' && t('roles.onPhone.savedNotMoved')}
            {stillToDo === 'merge' && t('roles.onPhone.savedNotMerged')}
          </p>
        )}
        <div className="flex flex-col gap-6 divide-y [&>*:not(:last-child)]:pb-6">
          <RenameRoleForm
            venueId={venueId}
            role={role}
            layout="page"
            formId={renameFormId}
            onUnsavedChange={(isUnsaved) => noteUnsaved('name', isUnsaved)}
            onDone={renamed}
          />
          {otherDepartments.length > 0 && (
            <MoveRoleForm
              venueId={venueId}
              role={role}
              others={otherDepartments}
              layout="page"
              formId={moveFormId}
              onUnsavedChange={(isUnsaved) => noteUnsaved('department', isUnsaved)}
              onDone={moved}
            />
          )}
          {sameDepartment.length > 0 && (
            <MergeRoleForm
              key={role.departmentId}
              venueId={venueId}
              role={role}
              others={sameDepartment}
              layout="page"
              onUnsavedChange={(isUnsaved) => noteUnsaved('merge', isUnsaved)}
              onDone={onDone}
            />
          )}
          <div>
            <ArchiveRoleDialog venueId={venueId} role={role} onDone={onDone} />
          </div>
        </div>
      </DialogBody>
      <DialogFooter>
        {otherDepartments.length > 0 && (
          <Button type="submit" form={moveFormId} variant="outline" disabled={isSaving}>
            {t('roles.manage.moveSubmit')}
          </Button>
        )}
        <Button type="submit" form={renameFormId} disabled={isSaving}>
          {t('roles.manage.save')}
        </Button>
      </DialogFooter>
    </>
  );
}
