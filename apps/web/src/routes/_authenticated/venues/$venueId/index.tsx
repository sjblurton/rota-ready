import { createFileRoute } from '@tanstack/react-router';
import { PageLoadError } from '@/components/page-load-error';
import { bankHolidaysQuery } from '@/features/bank-holidays/bank-holiday-queries';
import { departmentsQuery } from '@/features/departments/department-queries';
import { openingHoursQuery } from '@/features/opening-hours/opening-hours-queries';
import { planHasShiftNeeds, shiftNeedsQuery } from '@/features/shift-needs/shift-need-queries';
import { specialDaysQuery } from '@/features/special-days/special-day-queries';
import { rolesQuery } from '@/features/staff-members/role-queries';
import { VenueSettingsPage } from '@/features/venues/venue-settings-page';
import { venueQuery } from '@/features/venues/venue-queries';

export const Route = createFileRoute('/_authenticated/venues/$venueId/')({
  loader: async ({ context, params: { venueId } }) => {
    const [departments, venue] = await Promise.all([
      context.queryClient.query(departmentsQuery(venueId)),
      context.queryClient.query(venueQuery(venueId)),
      context.queryClient.query(rolesQuery(venueId)),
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
