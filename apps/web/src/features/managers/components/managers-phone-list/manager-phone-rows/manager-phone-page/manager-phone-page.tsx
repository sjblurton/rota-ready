import { apiErrorCode, type Department, type Manager } from '@rota-ready/shared';
import { useTranslation } from 'react-i18next';
import { askToConfirm } from '@/components/confirm-dialog/confirm-dialog';
import { DialogBody } from '@/components/dialog-body/dialog-body';
import { DepartmentAccessField } from '@/features/managers/components/department-access-field/department-access-field';
import { useRemoveManager } from '@/features/managers/queries/manager-mutations/manager-mutations';
import { hasErrorCode } from '@/lib/api/api';
import { Button } from '@/shadcn/components/ui/button';
import { DialogFooter } from '@/shadcn/components/ui/dialog';

type ManagerPhonePageProps = {
  venueId: string;
  manager: Manager;
  departments: Department[];
  onRemoved: () => void;
  focusAfterRemoving: () => HTMLElement | null;
};

function acceptAlreadyRemoved(error: Error) {
  if (!hasErrorCode(error, apiErrorCode.not_found)) {
    throw error;
  }
}

export function ManagerPhonePage({ venueId, manager, departments, ...props }: ManagerPhonePageProps) {
  const { t } = useTranslation();
  const remove = useRemoveManager({ venueId, managerId: manager.id }, { onSuccess: props.onRemoved });
  const hasOneDepartment = departments.length === 1;

  function ask() {
    askToConfirm({
      actionKey: `remove-manager:${manager.id}`,
      title: t('managers.remove.title', { email: manager.email }),
      consequence: t('managers.remove.hint'),
      confirmLabel: t('managers.remove.submit'),
      kind: 'destructive',
      onConfirm: () => remove.mutateAsync().catch(acceptAlreadyRemoved),
      focusIfOpenerGone: props.focusAfterRemoving,
    });
  }

  return (
    <>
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
        <Button type="button" variant="outline" className="text-destructive" aria-haspopup="dialog" onClick={ask}>
          {t('managers.remove.button')}
        </Button>
      </DialogFooter>
    </>
  );
}
