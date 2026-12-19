import { planAllows } from '@rota-ready/shared';
import { createFileRoute } from '@tanstack/react-router';
import { PageLoadError } from '@/components/page-load-error/page-load-error';
import { bankHolidaysQuery } from '@/features/bank-holidays/queries/bank-holiday-queries/bank-holiday-queries';
import { managersQuery } from '@/features/managers/queries/manager-queries/manager-queries';
import { departmentsQuery } from '@/features/departments/queries/department-queries/department-queries';
import { openingHoursQuery } from '@/features/opening-hours/queries/opening-hours-queries/opening-hours-queries';
import {
  planHasShiftNeeds,
  shiftNeedsQuery,
} from '@/features/shift-needs/queries/shift-need-queries/shift-need-queries';
import { specialDaysQuery } from '@/features/special-days/queries/special-day-queries/special-day-queries';
import { rolesQuery } from '@/features/staff-members/queries/role-queries/role-queries';
import { VenueSettingsPage } from '@/features/venues/components/venue-settings-page/venue-settings-page';
import { venueQuery } from '@/features/venues/queries/venue-queries/venue-queries';

export const Route = createFileRoute('/_authenticated/venues/$venueId/')({
  loader: async ({ context, params: { venueId } }) => {
    const [departments, venue] = await Promise.all([
      context.queryClient.query(departmentsQuery(venueId)),
      context.queryClient.query(venueQuery(venueId)),
      context.queryClient.query(rolesQuery(venueId)),
      context.queryClient
        .query(venueQuery(venueId))
        .then(({ plan }) =>
          planAllows[plan].managersAllowed ? context.queryClient.query(managersQuery(venueId)) : [],
        ),
      context.queryClient.query(specialDaysQuery(venueId)),
      context.queryClient.query(bankHolidaysQuery(venueId)),
    ]);
    const withShiftNeeds = planHasShiftNeeds(venue.plan);
    await Promise.all(
      departments.flatMap(({ id }) => {
        const department = { venueId, departmentId: id };
        const openingHours = context.queryClient.query(openingHoursQuery(department));
        return withShiftNeeds ? [openingHours, context.queryClient.query(shiftNeedsQuery(department))] : [openingHours];
      }),
    );
  },
  errorComponent: PageLoadError,
  component: VenueSettingsRoute,
});

function VenueSettingsRoute() {
  const { venueId } = Route.useParams();
  return <VenueSettingsPage venueId={venueId} />;
}
