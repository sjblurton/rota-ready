import { apiErrorCode, localDateOf, memberRole, weekStartOf } from '@rota-ready/shared';
import type { QueryClient } from '@tanstack/react-query';
import { createFileRoute, redirect } from '@tanstack/react-router';
import { z } from 'zod';
import { departmentsQuery } from '@/features/departments/queries/department-queries/department-queries';
import { rememberViewedWeek } from '@/features/rota/utils/last-viewed-week/last-viewed-week';
import { RotaLoadError } from '@/features/rota/components/rota-load-error/rota-load-error';
import { RotaPage } from '@/features/rota/components/rota-page/rota-page';
import { ViewerRotaPage } from '@/features/rota/components/viewer-rota-page/viewer-rota-page';
import {
  publishedRotaQuery,
  rotaQuery,
  rotaStatusesQuery,
  type RotaRef,
} from '@/features/rota/queries/rota-queries/rota-queries';
import { rolesQuery } from '@/features/staff-members/queries/role-queries/role-queries';
import { staffMembersQuery } from '@/features/staff-members/queries/staff-member-queries/staff-member-queries';
import { landingIfAccessWasLost } from '@/features/venues/utils/venue-landing/venue-landing';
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
    if (isManager && departments.length === 0) throw redirect({ to: '/ask-the-owner' });
    if (isManager) {
      await loadForManager(context.queryClient, rotaRef);
    } else {
      await Promise.all([
        context.queryClient.query(rotaQuery(rotaRef)),
        context.queryClient.query(rotaStatusesQuery(venueId, weekStart)),
        context.queryClient.query(staffMembersQuery(venueId)),
        context.queryClient.query(rolesQuery(venueId)),
      ]);
    }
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

async function loadForManager(queryClient: QueryClient, rotaRef: RotaRef) {
  const { venueId, departmentId, weekStart } = rotaRef;
  try {
    await Promise.all([
      queryClient.query({ ...publishedRotaQuery(rotaRef), retry: false }),
      queryClient.query(rotaStatusesQuery(venueId, weekStart)),
    ]);
  } catch (error) {
    if (!hasErrorCode(error, apiErrorCode.not_found)) throw error;
    const landing = await landingIfAccessWasLost(queryClient, venueId, departmentId);
    if (landing) throw redirect(landing);
    throw error;
  }
}

function RotaRoute() {
  const { department } = Route.useSearch();
  const { thisWeekStart, today, rotaRef, isManager } = Route.useLoaderData();
  if (isManager) {
    return <ViewerRotaPage rotaRef={rotaRef} department={department} thisWeekStart={thisWeekStart} today={today} />;
  }
  return <RotaPage rotaRef={rotaRef} department={department} thisWeekStart={thisWeekStart} today={today} />;
}
