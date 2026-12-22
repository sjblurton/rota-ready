import { useTranslation } from 'react-i18next';
import { Button } from '@/shadcn/components/ui/button';
import { DialogClose } from '@/components/dialog-close/dialog-close';

export function CancelButton() {
  const { t } = useTranslation();

  return (
    <DialogClose>
      <Button type="button" variant="outline">
        {t('specialDays.form.cancel')}
      </Button>
    </DialogClose>
  );
}
