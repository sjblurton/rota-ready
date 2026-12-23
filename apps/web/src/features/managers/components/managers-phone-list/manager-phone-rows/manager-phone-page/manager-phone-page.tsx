import type { Department, Manager } from '@rota-ready/shared';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { DialogBody } from '@/components/dialog-body/dialog-body';
import { DepartmentAccessField } from '@/features/managers/components/department-access-field/department-access-field';
import { RemoveManagerConfirmation } from '@/features/managers/components/remove-manager-confirmation/remove-manager-confirmation';
import { Button } from '@/shadcn/components/ui/button';
import { DialogFooter } from '@/shadcn/components/ui/dialog';

type ManagerPhonePageProps = { venueId: string; manager: Manager; departments: Department[]; onRemoved: () => void };

export function ManagerPhonePage({ venueId, manager, departments, onRemoved }: ManagerPhonePageProps) {
  const { t } = useTranslation();
  const [removal, setRemoval] = useState<'idle' | 'confirming' | 'cancelled'>('idle');
  const hasOneDepartment = departments.length === 1;

  return (
    <>
      <DialogBody>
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
            onRemoved={onRemoved}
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
    </>
  );
}
