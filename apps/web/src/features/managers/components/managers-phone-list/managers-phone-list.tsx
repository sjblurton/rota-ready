import { planAllows } from '@rota-ready/shared';
import { useSuspenseQuery } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { DialogBody } from '@/components/dialog-body/dialog-body';
import { venueQuery } from '@/features/venues/queries/venue-queries/venue-queries';
import { ManagerPhoneRows } from './manager-phone-rows/manager-phone-rows';

export function ManagersPhoneList({ venueId }: { venueId: string }) {
  const { t } = useTranslation();
  const { data: venue } = useSuspenseQuery(venueQuery(venueId));

  if (!planAllows[venue.plan].managersAllowed) {
    return (
      <DialogBody>
        <p className="text-sm text-muted-foreground">{t('managers.card.notOnPro')}</p>
      </DialogBody>
    );
  }
  return <ManagerPhoneRows venueId={venueId} />;
}
