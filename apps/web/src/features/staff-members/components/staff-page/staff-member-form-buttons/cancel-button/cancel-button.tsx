import { useContext } from 'react';
import { useTranslation } from 'react-i18next';
import { IsHeldOpenContext } from '@/lib/hold-open/hold-open';
import { useRequestLeave } from '@/lib/use-request-leave/use-request-leave';
import { Button } from '@/shadcn/components/ui/button';

export function CancelButton({ onCancel }: { onCancel: () => void }) {
  const { t } = useTranslation();
  const requestCancel = useRequestLeave(onCancel);
  const isHeld = useContext(IsHeldOpenContext);

  return (
    <Button type="button" variant="outline" disabled={isHeld} onClick={requestCancel}>
      {t('staff.sections.cancel')}
    </Button>
  );
}
