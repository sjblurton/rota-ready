import { ROLE_LIMIT } from '@rota-ready/shared';
import { useSuspenseQuery } from '@tanstack/react-query';
import { useRef } from 'react';
import { useTranslation } from 'react-i18next';
import { DialogBody } from '@/components/dialog-body/dialog-body';
import { Dialog } from '@/components/dialog/dialog';
import { LeaveGuardContext } from '@/lib/leave-guard-context/leave-guard-context';
import { DialogContent } from '@/components/dialog-content/dialog-content';
import { departmentsQuery } from '@/features/departments/queries/department-queries/department-queries';
import { rolesQuery } from '@/features/staff-members/queries/role-queries/role-queries';
import { DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/shadcn/components/ui/dialog';
import { AddRoleDialog } from './add-role-dialog/add-role-dialog';
import { RolePhoneGroups } from './role-phone-groups/role-phone-groups';
import { RolePhonePage } from './role-phone-page/role-phone-page';
import { useRolePage } from './use-role-page/use-role-page';

export function RolesPhoneList({ venueId }: { venueId: string }) {
  const { t } = useTranslation();
  const { data: roles } = useSuspenseQuery(rolesQuery(venueId));
  const { data: departments } = useSuspenseQuery(departmentsQuery(venueId));
  const footerButton = useRef<HTMLButtonElement>(null);
  const page = useRolePage({ roles, footerButton });

  return (
    <>
      <DialogBody>
        {roles.length === 0 && <p className="text-sm text-muted-foreground">{t('roles.onPhone.empty')}</p>}
        {roles.length > 0 && (
          <RolePhoneGroups departments={departments} roles={roles} rowIdPrefix={page.rowIdPrefix} onOpen={page.open} />
        )}
        <p className="text-sm text-muted-foreground">
          {t('roles.manage.count', { count: roles.length, limit: ROLE_LIMIT })}
        </p>
      </DialogBody>
      <DialogFooter>
        <AddRoleDialog venueId={venueId} ref={footerButton} onFull={page.focusRow} />
      </DialogFooter>
      <Dialog open={page.isOpen} onOpenChange={page.changeOpen}>
        <DialogContent onCloseAutoFocus={page.returnFocus}>
          <DialogHeader>
            <DialogTitle>{page.role?.name}</DialogTitle>
            <DialogDescription>{t('roles.onPhone.pageDescription')}</DialogDescription>
          </DialogHeader>
          <LeaveGuardContext value={page.leaveGuard}>
            {page.role && (
              <RolePhonePage
                key={page.role.id}
                venueId={venueId}
                role={page.role}
                roles={roles}
                departments={departments}
                onDone={page.close}
              />
            )}
          </LeaveGuardContext>
        </DialogContent>
      </Dialog>
    </>
  );
}
