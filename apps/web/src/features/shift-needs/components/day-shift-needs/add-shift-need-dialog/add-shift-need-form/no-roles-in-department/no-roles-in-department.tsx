import { useTranslation } from 'react-i18next';
import { DialogActions } from '@/components/dialog-actions/dialog-actions';

export function NoRolesInDepartment() {
  const { t } = useTranslation();

  return (
    <div className="flex flex-col gap-6">
      <p className="text-sm">{t('shiftNeeds.form.noRoles')}</p>
      <DialogActions second={{ label: t('shiftNeeds.form.cancel') }} />
    </div>
  );
}
