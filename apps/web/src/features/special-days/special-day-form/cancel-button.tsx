import { useTranslation } from 'react-i18next';
import { Button } from '@/components/ui/button';
import { DialogClose } from '@/components/ui/dialog';

export function CancelButton() {
  const { t } = useTranslation();

  return (
    <DialogClose asChild>
      <Button type="button" variant="outline">
        {t('specialDays.form.cancel')}
      </Button>
    </DialogClose>
  );
}
