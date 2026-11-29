import { createFileRoute } from '@tanstack/react-router';
import { useTranslation } from 'react-i18next';
import { PageLoadError } from '@/components/page-load-error';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { openingHoursQuery } from '@/features/opening-hours/opening-hours-queries';
import { UsualWeekCard } from '@/features/opening-hours/usual-week-card';
import { RenameVenueForm } from '@/features/venues/rename-venue-form';

export const Route = createFileRoute('/_authenticated/venues/$venueId/')({
  loader: ({ context, params }) => context.queryClient.query(openingHoursQuery(params.venueId)),
  errorComponent: PageLoadError,
  component: VenueSettingsPage,
});

function VenueSettingsPage() {
  const { t } = useTranslation();
  const { venueId } = Route.useParams();

  return (
    <div className="flex flex-col gap-6">
      <Card className="max-w-xl">
        <CardHeader>
          <CardTitle>
            <h2>{t('venue.rename.title')}</h2>
          </CardTitle>
        </CardHeader>
        <CardContent>
          <RenameVenueForm venueId={venueId} />
        </CardContent>
      </Card>
      <UsualWeekCard venueId={venueId} />
    </div>
  );
}
