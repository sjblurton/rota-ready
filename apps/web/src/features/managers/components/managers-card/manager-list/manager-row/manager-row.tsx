import { type Department, type Manager } from '@rota-ready/shared';
import { useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Button } from '@/shadcn/components/ui/button';
import { DepartmentAccessField } from '@/features/managers/components/department-access-field/department-access-field';
import { RemoveManagerConfirmation } from '@/features/managers/components/remove-manager-confirmation/remove-manager-confirmation';

type ManagerRowProps = {
  venueId: string;
  manager: Manager;
  departments: Department[];
};

export function ManagerRow({ venueId, manager, departments }: ManagerRowProps) {
  const { t } = useTranslation();
  const [removing, setRemoving] = useState(false);
  const removalButton = useRef<HTMLButtonElement>(null);
  const hasOneDepartment = departments.length === 1;

  function closeConfirmation() {
    setRemoving(false);
    removalButton.current?.focus();
  }

  return (
    <div role="group" aria-label={manager.email} className="flex flex-col gap-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="font-medium break-all">{manager.email}</span>
        <Button
          ref={removalButton}
          type="button"
          size="sm"
          variant="ghost"
          aria-label={t('managers.remove.label', { email: manager.email })}
          aria-expanded={removing}
          onClick={() => setRemoving(true)}
        >
          {t('managers.remove.button')}
        </Button>
      </div>
      {removing && (
        <RemoveManagerConfirmation
          venueId={venueId}
          manager={manager}
          layout="inline"
          onCancel={closeConfirmation}
          onRemoved={closeConfirmation}
        />
      )}
      <div className="flex flex-col gap-2">
        {departments.map((department) => (
          <DepartmentAccessField
            key={department.id}
            venueId={venueId}
            manager={manager}
            department={department}
            labelledBy={hasOneDepartment ? null : department.name}
          />
        ))}
      </div>
    </div>
  );
}
