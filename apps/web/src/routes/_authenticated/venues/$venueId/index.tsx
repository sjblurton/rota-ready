import { createFileRoute } from '@tanstack/react-router';
import { useTranslation } from 'react-i18next';
import { PageLoadError } from '@/components/page-load-error';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { DepartmentsCard } from '@/features/departments/departments-card';
import { openingHoursQuery } from '@/features/opening-hours/opening-hours-queries';
import { UsualWeekCard } from '@/features/opening-hours/usual-week-card';
import { specialDaysQuery } from '@/features/special-days/special-day-queries';
import { SpecialDaysCard } from '@/features/special-days/special-days-card';
import { rolesQuery } from '@/features/staff-members/role-queries';
import { RolesCard } from '@/features/staff-members/roles-card';
import { RenameVenueForm } from '@/features/venues/rename-venue-form';

export const Route = createFileRoute('/_authenticated/venues/$venueId/')({
  loader: ({ context, params }) =>
    Promise.all([
      context.queryClient.query(openingHoursQuery(params.venueId)),
      context.queryClient.query(rolesQuery(params.venueId)),
      context.queryClient.query(specialDaysQuery(params.venueId)),
    ]),
  errorComponent: PageLoadError,
  component: VenueSettingsPage,
});

function VenueSettingsPage() {
  const { t } = useTranslation();
  const { venueId } = Route.useParams();

  return (
    <div className="flex flex-col gap-6">
      <div className="grid gap-6 lg:grid-cols-3">
        <div className="flex flex-col gap-6">
          <Card>
            <CardHeader>
              <CardTitle>
                <h2>{t('venue.rename.title')}</h2>
              </CardTitle>
            </CardHeader>
            <CardContent>
              <RenameVenueForm venueId={venueId} />
            </CardContent>
          </Card>
          <DepartmentsCard venueId={venueId} />
        </div>
        <div className="lg:col-span-2">
          <RolesCard venueId={venueId} />
        </div>
      </div>
      <UsualWeekCard venueId={venueId} />
      <SpecialDaysCard venueId={venueId} />
    </div>
  );
}
