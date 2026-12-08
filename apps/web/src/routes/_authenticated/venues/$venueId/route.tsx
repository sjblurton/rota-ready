import { createFileRoute, Outlet } from '@tanstack/react-router';
import { FullPageLoadError } from '@/components/full-page-load-error';
import { departmentsQuery } from '@/features/departments/department-queries';
import { VenueLayout } from '@/features/venues/venue-layout';
import { venueQuery } from '@/features/venues/venue-queries';

export const Route = createFileRoute('/_authenticated/venues/$venueId')({
  loader: ({ context, params }) =>
    Promise.all([
      context.queryClient.query(venueQuery(params.venueId)),
      context.queryClient.query(departmentsQuery(params.venueId)),
    ]),
  errorComponent: FullPageLoadError,
  component: VenueRoute,
});

function VenueRoute() {
  const { venueId } = Route.useParams();
  return (
    <VenueLayout venueId={venueId}>
      <Outlet />
    </VenueLayout>
  );
}
