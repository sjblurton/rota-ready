import { useTranslation } from 'react-i18next';
import { DialogFooter } from '@/components/dialog-footer/dialog-footer';
import { DialogBody } from '@/components/dialog-body/dialog-body';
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
