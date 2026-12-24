import { memberRole, planAllows } from '@rota-ready/shared';
import type { QueryClient } from '@tanstack/react-query';
import { createFileRoute } from '@tanstack/react-router';
import { loadForOwnerOnly } from '@/features/venues/utils/redirect-manager-to-rota/redirect-manager-to-rota';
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
import { staffMembersQuery } from '@/features/staff-members/queries/staff-member-queries/staff-member-queries';
import { VenueSettingsPage } from '@/features/venues/components/venue-settings-page/venue-settings-page';
import { venueQuery } from '@/features/venues/queries/venue-queries/venue-queries';

export const Route = createFileRoute('/_authenticated/venues/$venueId/')({
  loader: ({ context, params: { venueId } }) =>
    loadForOwnerOnly(context.queryClient, venueId, () => loadSettings(context.queryClient, venueId)),
  errorComponent: PageLoadError,
  component: VenueSettingsRoute,
});

async function loadSettings(queryClient: QueryClient, venueId: string) {
  {
    void queryClient.query(staffMembersQuery(venueId)).catch(() => []);
    const [departments, venue] = await Promise.all([
      queryClient.query(departmentsQuery(venueId)),
      queryClient.query(venueQuery(venueId)),
      queryClient.query(rolesQuery(venueId)),
      queryClient
        .query(venueQuery(venueId))
        .then(({ plan, memberRole: role }) =>
          role === memberRole.owner && planAllows[plan].managersAllowed
            ? queryClient.query(managersQuery(venueId))
            : [],
        ),
      queryClient.query(specialDaysQuery(venueId)),
      queryClient.query(bankHolidaysQuery(venueId)),
    ]);
    const hasShiftNeeds = planHasShiftNeeds(venue.plan);
    await Promise.all(
      departments.flatMap(({ id }) => {
        const department = { venueId, departmentId: id };
        const openingHours = queryClient.query(openingHoursQuery(department));
        return hasShiftNeeds ? [openingHours, queryClient.query(shiftNeedsQuery(department))] : [openingHours];
      }),
    );
  }
}

function VenueSettingsRoute() {
  const { venueId } = Route.useParams();
  return <VenueSettingsPage venueId={venueId} />;
}
