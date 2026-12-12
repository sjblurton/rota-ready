import { localDateOf, weekStartOf } from '@rota-ready/shared';
import { createFileRoute } from '@tanstack/react-router';
import { z } from 'zod';
import { departmentsQuery } from '@/features/departments/queries/department-queries/department-queries';
import { openingHoursOfEveryDepartment } from '@/features/opening-hours/queries/opening-hours-queries/opening-hours-queries';
import { rememberViewedWeek } from '@/features/rota/utils/last-viewed-week/last-viewed-week';
import { RotaLoadError } from '@/features/rota/components/rota-load-error/rota-load-error';
import { RotaPage } from '@/features/rota/components/rota-page/rota-page';
import { rotaQuery, rotaStatusesQuery } from '@/features/rota/queries/rota-queries/rota-queries';
import { specialDaysQuery } from '@/features/special-days/queries/special-day-queries/special-day-queries';
import { rolesQuery } from '@/features/staff-members/queries/role-queries/role-queries';
import { staffMembersQuery } from '@/features/staff-members/queries/staff-member-queries/staff-member-queries';
import { unavailableDatesQuery } from '@/features/unavailable-dates/queries/unavailable-date-queries/unavailable-date-queries';
import { unavailableEveryWeekQuery } from '@/features/unavailable-every-week/queries/unavailable-every-week-queries/unavailable-every-week-queries';
import { venueQuery } from '@/features/venues/queries/venue-queries/venue-queries';

const rotaSearchSchema = z.object({
  department: z.uuid().optional().catch(undefined),
});

export const Route = createFileRoute('/_authenticated/venues/$venueId/rota/$weekStart')({
  validateSearch: rotaSearchSchema,
  loaderDeps: ({ search }) => ({ department: search.department }),
  loader: async ({ context, params, deps }) => {
    const { venueId, weekStart } = params;
    const [venue, departments] = await Promise.all([
      context.queryClient.query(venueQuery(venueId)),
      context.queryClient.query(departmentsQuery(venueId)),
    ]);
    const departmentId = deps.department ?? departments[0]?.id ?? '';
    const rotaRef = { venueId, departmentId, weekStart };
    await Promise.all([
      context.queryClient.query(rotaQuery(rotaRef)),
      context.queryClient.query(rotaStatusesQuery(venueId, weekStart)),
      context.queryClient.query(staffMembersQuery(venueId)),
      context.queryClient.query(rolesQuery(venueId)),
      ...openingHoursOfEveryDepartment(venueId, departments).map((query) => context.queryClient.query(query)),
      context.queryClient.query(specialDaysQuery(venueId)),
      context.queryClient.query(unavailableDatesQuery(venueId)),
      context.queryClient.query(unavailableEveryWeekQuery(venueId)),
    ]);
    rememberViewedWeek(venueId, weekStart);
    const now = new Date();
    return { thisWeekStart: weekStartOf(now, venue.timeZone), today: localDateOf(now, venue.timeZone), rotaRef };
  },
  errorComponent: RotaLoadError,
  component: RotaRoute,
});

function RotaRoute() {
  const { department } = Route.useSearch();
  const { thisWeekStart, today, rotaRef } = Route.useLoaderData();
  return <RotaPage rotaRef={rotaRef} department={department} thisWeekStart={thisWeekStart} today={today} />;
}
