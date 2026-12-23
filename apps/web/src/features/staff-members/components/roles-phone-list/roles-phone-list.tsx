import { ROLE_LIMIT, type Role } from '@rota-ready/shared';
import { useSuspenseQuery } from '@tanstack/react-query';
import { useId, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { DialogBody } from '@/components/dialog-body/dialog-body';
import { Dialog } from '@/components/dialog/dialog';
import { LeaveGuardDialog } from '@/components/leave-guard-dialog/leave-guard-dialog';
import { LeaveGuardContext } from '@/lib/leave-guard-context/leave-guard-context';
import { useLeaveGuard } from '@/lib/use-leave-guard/use-leave-guard';
import { DialogContent } from '@/components/dialog-content/dialog-content';
import { departmentsQuery } from '@/features/departments/queries/department-queries/department-queries';
import { rolesByDepartment } from '@/features/departments/utils/roles-by-department/roles-by-department';
import { useIsChangingRole } from '@/features/staff-members/queries/role-mutations/role-mutations';
import { rolesQuery } from '@/features/staff-members/queries/role-queries/role-queries';
import { DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/shadcn/components/ui/dialog';
import { ItemGroup } from '@/shadcn/components/ui/item';
import { AddRoleDialog } from './add-role-dialog/add-role-dialog';
import { RolePhonePage } from './role-phone-page/role-phone-page';
import { RolePhoneRow } from './role-phone-row/role-phone-row';

export function RolesPhoneList({ venueId }: { venueId: string }) {
  const { t } = useTranslation();
  const { data: roles } = useSuspenseQuery(rolesQuery(venueId));
  const { data: departments } = useSuspenseQuery(departmentsQuery(venueId));
  const [opened, setOpened] = useState<Role | null>(null);
  const [isOpen, setIsOpen] = useState(false);
  const footerButton = useRef<HTMLButtonElement>(null);
  const rowIdPrefix = useId();
  const current = roles.find((role) => role.id === opened?.id) ?? opened;
  const leaveGuard = useLeaveGuard({ onLeave: () => setIsOpen(false) });
  const isSaving = useIsChangingRole(opened?.id ?? '');

  function open(role: Role) {
    setOpened(role);
    setIsOpen(true);
  }

  function changeRolePageOpen(isNextOpen: boolean) {
    if (isNextOpen) {
      setIsOpen(true);
      return;
    }
    if (isSaving) {
      return;
    }
    leaveGuard.guard.requestLeave();
  }

  function focusRow(roleId: string) {
    document.getElementById(`${rowIdPrefix}-${roleId}`)?.focus();
  }

  function rows(label: string, shown: Role[]) {
    return (
      <ItemGroup aria-label={label} className="shrink-0 gap-0 divide-y border-y">
        {shown.map((role) => (
          <RolePhoneRow key={role.id} id={`${rowIdPrefix}-${role.id}`} role={role} onOpen={open} />
        ))}
      </ItemGroup>
    );
  }

  return (
    <>
      <DialogBody>
        {roles.length === 0 && <p className="text-sm text-muted-foreground">{t('roles.onPhone.empty')}</p>}
        {roles.length > 0 && departments.length < 2 && rows(t('roles.card.title'), roles)}
        {roles.length > 0 &&
          departments.length > 1 &&
          rolesByDepartment(departments, roles)
            .filter((group) => group.roles.length > 0)
            .map(({ department, roles: departmentRoles }) => (
              <section key={department.id} className="flex flex-col gap-1">
                <h3 className="text-sm font-medium">{department.name}</h3>
                {rows(t('roles.card.inDepartment', { department: department.name }), departmentRoles)}
              </section>
            ))}
        <p className="text-sm text-muted-foreground">
          {t('roles.manage.count', { count: roles.length, limit: ROLE_LIMIT })}
        </p>
      </DialogBody>
      <DialogFooter>
        <AddRoleDialog venueId={venueId} ref={footerButton} onFull={focusRow} />
      </DialogFooter>
      <Dialog open={isOpen} onOpenChange={changeRolePageOpen}>
        <DialogContent
          onCloseAutoFocus={(event) => {
            event.preventDefault();
            const row = opened && document.getElementById(`${rowIdPrefix}-${opened.id}`);
            (row ?? footerButton.current)?.focus();
          }}
        >
          <DialogHeader>
            <DialogTitle>{current?.name}</DialogTitle>
            <DialogDescription>{t('roles.onPhone.pageDescription')}</DialogDescription>
          </DialogHeader>
          <LeaveGuardContext value={leaveGuard.guard}>
            {current && (
              <RolePhonePage
                key={current.id}
                venueId={venueId}
                role={current}
                roles={roles}
                departments={departments}
                onDone={() => setIsOpen(false)}
              />
            )}
          </LeaveGuardContext>
        </DialogContent>
      </Dialog>
      <LeaveGuardDialog
        open={leaveGuard.isAsking}
        onKeepEditing={leaveGuard.keepEditing}
        onDiscard={leaveGuard.discard}
      />
    </>
  );
}
