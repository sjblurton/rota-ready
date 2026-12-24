import { ROLE_LIMIT } from '@rota-ready/shared';
import { useRef } from 'react';
import { useTranslation } from 'react-i18next';
import { DialogDescription } from '@/components/dialog-description/dialog-description';
import { DialogFooter } from '@/components/dialog-footer/dialog-footer';
import { DialogHeader } from '@/components/dialog-header/dialog-header';
import { DialogTitle } from '@/components/dialog-title/dialog-title';
import { DialogBody } from '@/components/dialog-body/dialog-body';
import { Dialog } from '@/components/dialog/dialog';
import { LeaveGuardContext } from '@/lib/leave-guard-context/leave-guard-context';
import { DialogContent } from '@/components/dialog-content/dialog-content';
import { AddRoleDialog } from '@/features/staff-members/components/add-role-dialog/add-role-dialog';
import { Button } from '@/shadcn/components/ui/button';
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
          <RolePhoneGroups
            departments={departments}
            roles={roles}
            countStaff={list.countStaff}
            registerRow={list.registerRow}
            onOpen={list.open}
          />
        )}
        <p className="text-sm text-muted-foreground">
          {t('roles.manage.count', { count: roles.length, limit: ROLE_LIMIT })}
        </p>
      </DialogBody>
      <DialogFooter>
        <AddRoleDialog venueId={venueId} onFull={list.focusRow}>
          <Button ref={footerButton}>{t('roles.onPhone.addButton')}</Button>
        </AddRoleDialog>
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
