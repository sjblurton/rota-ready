import { apiErrorCode, localDateOf, memberRole, weekStartOf } from '@rota-ready/shared';
import { createFileRoute, redirect } from '@tanstack/react-router';
import { z } from 'zod';
import {
  departmentsQuery,
  refreshingDepartmentsQuery,
} from '@/features/departments/queries/department-queries/department-queries';
import { rememberViewedWeek } from '@/features/rota/utils/last-viewed-week/last-viewed-week';
import { RotaLoadError } from '@/features/rota/components/rota-load-error/rota-load-error';
import { RotaPage } from '@/features/rota/components/rota-page/rota-page';
import { ManagerRotaPage } from '@/features/rota/components/manager-rota-page/manager-rota-page';
import { publishedRotaQuery, rotaQuery, rotaStatusesQuery } from '@/features/rota/queries/rota-queries/rota-queries';
import { rolesQuery } from '@/features/staff-members/queries/role-queries/role-queries';
import { staffMembersQuery } from '@/features/staff-members/queries/staff-member-queries/staff-member-queries';
import { hasErrorCode } from '@/lib/api/api';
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
    const isManager = venue.memberRole === memberRole.manager;
    const listed = isManager ? await context.queryClient.query(refreshingDepartmentsQuery(venueId)) : departments;
    const isViewer = isManager && !listed.find(({ id }) => id === departmentId)?.canEdit;
    if (isManager && !deps.department && listed.length === 0) {
      throw redirect({ to: '/ask-the-owner' });
    }
    const loadingViewer = () => [
      context.queryClient.query({ ...publishedRotaQuery(rotaRef), retry: false }),
      context.queryClient.query(rotaStatusesQuery({ venueId, weekStart })),
    ];
    const loadingEditor = () => [
      context.queryClient.query(rotaQuery(rotaRef)),
      context.queryClient.query(rotaStatusesQuery({ venueId, weekStart })),
      context.queryClient.query(staffMembersQuery(venueId)),
      context.queryClient.query(rolesQuery(venueId)),
    ];
    await Promise.all<unknown>(isViewer ? loadingViewer() : loadingEditor()).catch((error: unknown) => {
      const canHaveLostIt = departments.length === 0 || departments.some(({ id }) => id === departmentId);
      if (isManager && canHaveLostIt && hasErrorCode(error, apiErrorCode.not_found)) {
        throw redirect({ to: '/ask-the-owner' });
      }
      throw error;
    });
    const now = new Date();
    const departmentShown = departments.find((department) => department.id === deps.department);
    rememberViewedWeek(venueId, { weekStart, departmentId: departmentShown?.id }, now);
    return {
      thisWeekStart: weekStartOf(now, venue.timeZone),
      today: localDateOf(now, venue.timeZone),
      rotaRef,
      isManager,
    };
  },
  errorComponent: RotaLoadError,
  component: RotaRoute,
});

function RotaRoute() {
  const { department } = Route.useSearch();
  const { thisWeekStart, today, rotaRef, isManager } = Route.useLoaderData();
  const page = <RotaPage rotaRef={rotaRef} department={department} thisWeekStart={thisWeekStart} today={today} />;
  if (!isManager) {
    return page;
  }
  return (
    <ManagerRotaPage rotaRef={rotaRef} thisWeekStart={thisWeekStart} today={today}>
      {page}
    </ManagerRotaPage>
  );
}
