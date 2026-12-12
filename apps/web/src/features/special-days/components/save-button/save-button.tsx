import { useTranslation } from 'react-i18next';
import { Button } from '@/shadcn/components/ui/button';

export function SaveButton({ saving }: { saving: boolean }) {
  const { t } = useTranslation();

  return (
    <Button type="submit" disabled={saving}>
      {t('specialDays.form.submit')}
    </Button>
  );
}
