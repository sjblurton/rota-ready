import { useTranslation } from 'react-i18next';
import { useRequestLeave } from '@/lib/use-request-leave/use-request-leave';
import { Button } from '@/shadcn/components/ui/button';

export function CancelButton({ onCancel }: { onCancel: () => void }) {
  const { t } = useTranslation();
  const requestCancel = useRequestLeave(onCancel);

  return (
    <Button type="button" variant="outline" onClick={requestCancel}>
      {t('staff.sections.cancel')}
    </Button>
  );
}
