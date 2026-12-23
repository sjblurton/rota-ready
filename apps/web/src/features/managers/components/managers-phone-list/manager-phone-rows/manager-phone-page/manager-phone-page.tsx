import type { Department, Manager } from '@rota-ready/shared';
import { useState, type ComponentProps } from 'react';
import { useTranslation } from 'react-i18next';
import { DialogBody } from '@/components/dialog-body/dialog-body';
import { DialogContent } from '@/components/dialog-content/dialog-content';
import { DepartmentAccessField } from '@/features/managers/components/department-access-field/department-access-field';
import { RemoveManagerConfirmation } from '@/features/managers/components/remove-manager-confirmation/remove-manager-confirmation';
import { useIsRemovingManager } from '@/features/managers/queries/manager-mutations/manager-mutations';
import { Button } from '@/shadcn/components/ui/button';
import { DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/shadcn/components/ui/dialog';

type ManagerPhonePageProps = {
  venueId: string;
  manager: Manager;
  departments: Department[];
  onRemoved: () => void;
  onCloseAutoFocus: NonNullable<ComponentProps<typeof DialogContent>['onCloseAutoFocus']>;
};

export function ManagerPhonePage({ venueId, manager, departments, ...props }: ManagerPhonePageProps) {
  const { t } = useTranslation();
  const [removal, setRemoval] = useState<'idle' | 'confirming' | 'cancelled'>('idle');
  const isRemoving = useIsRemovingManager(manager.id);
  const hasOneDepartment = departments.length === 1;

  return (
    <DialogContent
      onCloseAutoFocus={props.onCloseAutoFocus}
      onEscapeKeyDown={(event) => {
        if (removal !== 'confirming') {
          return;
        }
        event.preventDefault();
        if (!isRemoving) {
          setRemoval('cancelled');
        }
      }}
    >
      <DialogHeader>
        <DialogTitle className="wrap-anywhere">{manager.email}</DialogTitle>
        <DialogDescription>{t('managers.onPhone.pageDescription')}</DialogDescription>
      </DialogHeader>
      <DialogBody className="**:data-[slot=native-select]:h-11 **:data-[slot=native-select]:text-base">
        {departments.map((department) => (
          <DepartmentAccessField
            key={department.id}
            venueId={venueId}
            manager={manager}
            department={department}
            labelledBy={hasOneDepartment ? null : department.name}
          />
        ))}
      </DialogBody>
      <DialogFooter>
        {removal === 'confirming' && (
          <RemoveManagerConfirmation
            venueId={venueId}
            manager={manager}
            layout="footer"
            onCancel={() => setRemoval('cancelled')}
            onRemoved={props.onRemoved}
          />
        )}
        {removal !== 'confirming' && (
          <Button
            type="button"
            variant="outline"
            className="text-destructive"
            autoFocus={removal === 'cancelled'}
            onClick={() => setRemoval('confirming')}
          >
            {t('managers.remove.button')}
          </Button>
        )}
      </DialogFooter>
    </DialogContent>
  );
}
