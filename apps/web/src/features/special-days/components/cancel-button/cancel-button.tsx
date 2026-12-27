import { useTranslation } from 'react-i18next';
import { DialogCancel } from '@/components/dialog-cancel/dialog-cancel';
import { DialogClose } from '@/shadcn/components/ui/dialog';

export function CancelButton() {
  const { t } = useTranslation();

  return (
    <DialogClose asChild>
      <DialogCancel>{t('specialDays.form.cancel')}</DialogCancel>
    </DialogClose>
  );
}
