import { createFileRoute, redirect } from '@tanstack/react-router';
import { weekToOpen } from '@/features/rota/utils/week-to-open/week-to-open';
import { departmentsQuery } from '@/features/departments/queries/department-queries/department-queries';
import { venueQuery } from '@/features/venues/queries/venue-queries/venue-queries';

export const Route = createFileRoute('/_authenticated/venues/$venueId/rota/')({
  beforeLoad: async ({ context, params }) => {
    const { venueId } = params;
    const [venue, departments] = await Promise.all([
      context.queryClient.query(venueQuery(venueId)),
      context.queryClient.query(departmentsQuery(venueId)),
    ]);
    const { weekStart, departmentId } = weekToOpen(venueId, { now: new Date(), timeZone: venue.timeZone });
    const department = departments.find((each) => each.id === departmentId);
    throw redirect({
      to: '/venues/$venueId/rota/$weekStart',
      params: { venueId, weekStart },
      search: { department: department?.id },
    });
  },
});
