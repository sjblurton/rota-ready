import { createFileRoute } from '@tanstack/react-router';
import { PageLoadError } from '@/components/page-load-error';
import { departmentsQuery } from '@/features/departments/department-queries';
import { rolesQuery } from '@/features/staff-members/role-queries';
import { staffMembersQuery } from '@/features/staff-members/staff-member-queries';
import { StaffPage } from '@/features/staff-members/staff-page';
import { unavailableDatesQuery } from '@/features/unavailable-dates/unavailable-date-queries';
import { unavailableEveryWeekQuery } from '@/features/unavailable-every-week/unavailable-every-week-queries';

export const Route = createFileRoute('/_authenticated/venues/$venueId/staff')({
  loader: ({ context, params }) =>
    Promise.all([
      context.queryClient.query(staffMembersQuery(params.venueId)),
      context.queryClient.query(rolesQuery(params.venueId)),
      context.queryClient.query(departmentsQuery(params.venueId)),
      context.queryClient.query(unavailableDatesQuery(params.venueId)),
      context.queryClient.query(unavailableEveryWeekQuery(params.venueId)),
    ]),
  errorComponent: PageLoadError,
  component: StaffRoute,
});

function StaffRoute() {
  const { venueId } = Route.useParams();
  return <StaffPage venueId={venueId} />;
}
