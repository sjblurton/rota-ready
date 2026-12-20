import { weekStartOf } from '@rota-ready/shared';
import { createFileRoute, redirect } from '@tanstack/react-router';
import { lastViewedWeek } from '@/features/rota/utils/last-viewed-week/last-viewed-week';
import { departmentsQuery } from '@/features/departments/queries/department-queries/department-queries';
import { venueQuery } from '@/features/venues/queries/venue-queries/venue-queries';

export const Route = createFileRoute('/_authenticated/venues/$venueId/rota/')({
  beforeLoad: async ({ context, params }) => {
    const { venueId } = params;
    const [venue, departments] = await Promise.all([
      context.queryClient.query(venueQuery(venueId)),
      context.queryClient.query(departmentsQuery(venueId)),
    ]);
    const now = new Date();
    const viewed = lastViewedWeek(venueId, { now, timeZone: venue.timeZone });
    const department = departments.find((each) => each.id === viewed?.departmentId);
    throw redirect({
      to: '/venues/$venueId/rota/$weekStart',
      params: { venueId, weekStart: viewed?.weekStart ?? weekStartOf(now, venue.timeZone) },
      search: { department: department?.id },
    });
  },
});
