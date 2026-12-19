import { createFileRoute } from '@tanstack/react-router';
import { redirectManagerToRota } from '@/features/venues/utils/redirect-manager-to-rota/redirect-manager-to-rota';
import { PageLoadError } from '@/components/page-load-error/page-load-error';
import { departmentsQuery } from '@/features/departments/queries/department-queries/department-queries';
import { rolesQuery } from '@/features/staff-members/queries/role-queries/role-queries';
import { staffMembersQuery } from '@/features/staff-members/queries/staff-member-queries/staff-member-queries';
import { StaffPage } from '@/features/staff-members/components/staff-page/staff-page';
import { unavailableDatesQuery } from '@/features/unavailable-dates/queries/unavailable-date-queries/unavailable-date-queries';
import { unavailableEveryWeekQuery } from '@/features/unavailable-every-week/queries/unavailable-every-week-queries/unavailable-every-week-queries';

export const Route = createFileRoute('/_authenticated/venues/$venueId/staff')({
  beforeLoad: ({ context, params }) => redirectManagerToRota(context.queryClient, params.venueId),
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
