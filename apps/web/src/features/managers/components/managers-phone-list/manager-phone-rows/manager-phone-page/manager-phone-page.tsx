import { type Department, type Manager } from '@rota-ready/shared';
import { useTranslation } from 'react-i18next';
import { DialogFooter } from '@/components/dialog-footer/dialog-footer';
import { DialogBody } from '@/components/dialog-body/dialog-body';
import { DepartmentAccessField } from '@/features/managers/components/department-access-field/department-access-field';
import { Button } from '@/shadcn/components/ui/button';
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
        <div className="flex shrink-0 flex-col gap-4 **:data-[slot=native-select]:h-11 **:data-[slot=native-select]:text-base">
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
      </DialogBody>
      <DialogFooter>
        <Button
          type="button"
          variant="outline"
          className="text-destructive"
          aria-haspopup="dialog"
          onClick={askToRemove}
        >
          {t('managers.remove.button')}
        </Button>
      </DialogFooter>
    </>
  );
}
