import { memberRole, rotaStatus, type Rota } from '@rota-ready/shared';
import { skipToken, useQuery } from '@tanstack/react-query';
import { useMatch, useMatchRoute, useParams } from '@tanstack/react-router';
import { helpTaskBySlug, type HelpTaskSlug } from '@/features/help/utils/help-tasks/help-tasks';
import { rotaQuery } from '@/features/rota/queries/rota-queries/rota-queries';
import { venueQuery } from '@/features/venues/queries/venue-queries/venue-queries';

function useShownVenue() {
  const { venueId } = useParams({ strict: false });
  const { data: venue } = useQuery({ ...venueQuery(venueId ?? ''), ...(!venueId && { queryFn: skipToken }) });
  return venue;
}

function useShownRotaStatus(): Rota['status'] | undefined {
  const match = useMatch({ from: '/_authenticated/venues/$venueId/rota/$weekStart', shouldThrow: false });
  const rotaRef = match?.loaderData?.rotaRef;
  const { data: rota } = useQuery({
    ...rotaQuery(rotaRef ?? { venueId: '', departmentId: '', weekStart: '' }),
    staleTime: Infinity,
    enabled: false,
  });
  if (!match) {
    return undefined;
  }
  return rota?.status ?? rotaStatus.draft;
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
