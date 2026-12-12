import { createFileRoute, Outlet } from '@tanstack/react-router';
import { FullPageLoadError } from '@/components/full-page-load-error/full-page-load-error';
import { departmentsQuery } from '@/features/departments/queries/department-queries/department-queries';
import { VenueLayout } from '@/features/venues/components/venue-layout/venue-layout';
import { venueQuery } from '@/features/venues/queries/venue-queries/venue-queries';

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
