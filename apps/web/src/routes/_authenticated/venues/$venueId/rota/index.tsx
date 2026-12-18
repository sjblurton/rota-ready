import { weekStartOf } from '@rota-ready/shared';
import { createFileRoute, redirect } from '@tanstack/react-router';
import { z } from 'zod';
import { lastViewedWeek } from '@/features/rota/utils/last-viewed-week/last-viewed-week';
import { venueQuery } from '@/features/venues/queries/venue-queries/venue-queries';

const rotaIndexSearchSchema = z.object({
  thisWeek: z.literal(true).optional().catch(undefined),
});

export const Route = createFileRoute('/_authenticated/venues/$venueId/rota/')({
  validateSearch: rotaIndexSearchSchema,
  beforeLoad: async ({ context, params, search }) => {
    const venue = await context.queryClient.query(venueQuery(params.venueId));
    throw redirect({
      to: '/venues/$venueId/rota/$weekStart',
      params: {
        venueId: params.venueId,
        weekStart:
          (search.thisWeek ? undefined : lastViewedWeek(params.venueId)) ?? weekStartOf(new Date(), venue.timeZone),
      },
    });
  },
});
