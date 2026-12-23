import { useTranslation } from 'react-i18next';
import { DialogBody } from '@/components/dialog-body/dialog-body';
import { DialogFooter } from '@/shadcn/components/ui/dialog';
import { CancelButton } from '../../../cancel-button/cancel-button';

export function NoRolesInDepartment() {
  const { t } = useTranslation();

  return (
    <div className="flex flex-col gap-6">
      <DialogBody>
        <p className="text-sm">{t('shiftNeeds.form.noRoles')}</p>
      </DialogBody>
      <DialogFooter>
        <CancelButton />
      </DialogFooter>
    </div>
  );
}
