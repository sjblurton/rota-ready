import { memberRole, rotaStatus, type Rota } from '@rota-ready/shared';
import { skipToken, useQuery } from '@tanstack/react-query';
import { useMatch, useMatchRoute, useParams } from '@tanstack/react-router';
import { departmentsQuery } from '@/features/departments/queries/department-queries/department-queries';
import { helpTaskBySlug, type HelpTaskSlug } from '@/features/help/utils/help-tasks/help-tasks';
import { rotaStatusesQuery } from '@/features/rota/queries/rota-queries/rota-queries';
import { venueQuery } from '@/features/venues/queries/venue-queries/venue-queries';

function useShownVenue() {
  const { venueId } = useParams({ strict: false });
  const { data: venue } = useQuery({ ...venueQuery(venueId ?? ''), ...(!venueId && { queryFn: skipToken }) });
  return venue;
}

function useShownRotaStatus(): Rota['status'] | undefined {
  const rota = useMatch({ from: '/_authenticated/venues/$venueId/rota/$weekStart', shouldThrow: false });
  const venueId = rota?.params.venueId ?? '';
  const weekStart = rota?.params.weekStart ?? '';
  const { data: departments } = useQuery({ ...departmentsQuery(venueId), ...(!rota && { queryFn: skipToken }) });
  const { data: statuses } = useQuery({
    ...rotaStatusesQuery({ venueId, weekStart }),
    ...(!rota && { queryFn: skipToken }),
  });
  if (!rota) {
    return undefined;
  }
  const departmentId = rota.search.department ?? departments?.[0]?.id;
  return statuses?.find((each) => each.departmentId === departmentId)?.status ?? rotaStatus.draft;
}

type ScreenHelpArguments = { isStaffPage: boolean; shownRotaStatus: Rota['status'] | undefined };

function screenHelpSlug({ isStaffPage, shownRotaStatus }: ScreenHelpArguments): HelpTaskSlug {
  if (shownRotaStatus) {
    return shownRotaStatus === rotaStatus.published ? 'see-whos-confirmed' : 'build-a-week';
  }
  if (isStaffPage) {
    return 'add-your-staff';
  }
  return 'set-up-your-venue';
}

export function usePhoneHeader() {
  const venue = useShownVenue();
  const shownRotaStatus = useShownRotaStatus();
  const matchRoute = useMatchRoute();
  const isStaffPage = Boolean(matchRoute({ to: '/venues/$venueId/staff' }));
  const helpTask =
    venue?.memberRole === memberRole.owner
      ? helpTaskBySlug(screenHelpSlug({ isStaffPage, shownRotaStatus }))
      : undefined;

  return { venueName: venue?.name, helpTask };
}
