import { type Department, type Manager } from '@rota-ready/shared';
import { useTranslation } from 'react-i18next';
import { DialogFooter } from '@/components/dialog-footer/dialog-footer';
import { DialogBody } from '@/components/dialog-body/dialog-body';
import { DialogDescription } from '@/components/dialog-description/dialog-description';
import { DepartmentAccessField } from '@/features/managers/components/department-access-field/department-access-field';
import { DestructiveButton } from '@/components/destructive-button/destructive-button';
import { useAskToRemoveManager } from './use-ask-to-remove-manager/use-ask-to-remove-manager';

type ManagerPhonePageProps = {
  venueId: string;
  manager: Manager;
  departments: Department[];
  onRemoved: () => void;
  focusAfterRemoving: () => HTMLElement | null;
};

export function ManagerPhonePage({ venueId, manager, departments, ...props }: ManagerPhonePageProps) {
  const { t } = useTranslation();
  const askToRemove = useAskToRemoveManager({ venueId, manager, ...props });
  const hasOneDepartment = departments.length === 1;

  return (
    <>
      <DialogBody>
        <DialogDescription>{t('managers.onPhone.pageDescription')}</DialogDescription>
        <div className="flex shrink-0 flex-col gap-4">
          {departments.map((department) => (
            <DepartmentAccessField
              key={department.id}
              venueId={venueId}
              manager={manager}
              department={department}
              labelledBy={hasOneDepartment ? null : department.name}
              layout="stacked"
            />
          ))}
        </div>
      </DialogBody>
      <DialogFooter>
        <DestructiveButton type="button" aria-haspopup="dialog" onClick={askToRemove}>
          {t('managers.remove.button')}
        </DestructiveButton>
      </DialogFooter>
    </>
  );
}
