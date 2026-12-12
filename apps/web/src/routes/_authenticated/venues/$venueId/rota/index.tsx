import { weekStartOf } from '@rota-ready/shared';
import { createFileRoute, redirect } from '@tanstack/react-router';
import { lastViewedWeek } from '@/features/rota/utils/last-viewed-week/last-viewed-week';
import { venueQuery } from '@/features/venues/queries/venue-queries/venue-queries';

export const Route = createFileRoute('/_authenticated/venues/$venueId/rota/')({
  beforeLoad: async ({ context, params }) => {
    const venue = await context.queryClient.query(venueQuery(params.venueId));
    throw redirect({
      to: '/venues/$venueId/rota/$weekStart',
      params: {
        venueId: params.venueId,
        weekStart: lastViewedWeek(params.venueId) ?? weekStartOf(new Date(), venue.timeZone),
      },
    });
  },
});
