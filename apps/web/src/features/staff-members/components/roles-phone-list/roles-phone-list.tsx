import { ROLE_LIMIT } from '@rota-ready/shared';
import { useRef } from 'react';
import { useTranslation } from 'react-i18next';
import { DialogBody } from '@/components/dialog-body/dialog-body';
import { Dialog } from '@/components/dialog/dialog';
import { LeaveGuardContext } from '@/lib/leave-guard-context/leave-guard-context';
import { DialogContent } from '@/components/dialog-content/dialog-content';
import { DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/shadcn/components/ui/dialog';
import { AddRoleDialog } from './add-role-dialog/add-role-dialog';
import { RolePhoneGroups } from './role-phone-groups/role-phone-groups';
import { RolePhonePage } from './role-phone-page/role-phone-page';
import { useRolesPhoneList } from './use-roles-phone-list/use-roles-phone-list';

export function RolesPhoneList({ venueId }: { venueId: string }) {
  const { t } = useTranslation();
  const footerButton = useRef<HTMLButtonElement>(null);
  const list = useRolesPhoneList({ venueId, footerButton });
  const { roles, departments, openedRole } = list;

  return (
    <>
      <DialogBody>
        {roles.length === 0 && <p className="text-sm text-muted-foreground">{t('roles.onPhone.empty')}</p>}
        {roles.length > 0 && (
          <RolePhoneGroups departments={departments} roles={roles} rowIdPrefix={list.rowIdPrefix} onOpen={list.open} />
        )}
        <p className="text-sm text-muted-foreground">
          {t('roles.manage.count', { count: roles.length, limit: ROLE_LIMIT })}
        </p>
      </DialogBody>
      <DialogFooter>
        <AddRoleDialog venueId={venueId} ref={footerButton} onFull={list.focusRow} />
      </DialogFooter>
      <Dialog open={list.isOpen} onOpenChange={list.changeOpen}>
        <DialogContent onCloseAutoFocus={list.returnFocus}>
          <DialogHeader>
            <DialogTitle>{openedRole?.name}</DialogTitle>
            <DialogDescription>{t('roles.onPhone.pageDescription')}</DialogDescription>
          </DialogHeader>
          <LeaveGuardContext value={list.leaveGuard}>
            {openedRole && (
              <RolePhonePage
                key={openedRole.id}
                venueId={venueId}
                role={openedRole}
                roles={roles}
                departments={departments}
                onDone={list.close}
              />
            )}
          </LeaveGuardContext>
        </DialogContent>
      </Dialog>
    </>
  );
}
