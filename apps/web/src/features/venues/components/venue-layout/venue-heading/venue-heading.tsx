import { useSuspenseQuery } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { WeekAnnouncement } from '@/features/rota/components/week-announcement/week-announcement';
import { venueQuery } from '@/features/venues/queries/venue-queries/venue-queries';

export function VenueHeading({ venueId }: { venueId: string }) {
  const { t } = useTranslation();
  const { data: venue } = useSuspenseQuery(venueQuery(venueId));

  return (
    <div className="flex flex-col gap-1">
      <h1 className="text-2xl font-semibold">{venue.name}</h1>
      <p className="text-sm text-muted-foreground">{t('venue.timeZoneValue', { timeZone: venue.timeZone })}</p>
      <WeekAnnouncement />
    </div>
  );
}
