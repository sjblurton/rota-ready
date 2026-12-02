import { planAllows, rotaSchema, rotaStatus, type Shift } from '@rota-ready/shared';
import { queryOptions, useSuspenseQuery, type QueryClient } from '@tanstack/react-query';
import { staffMembersQuery } from '@/features/staff-members/staff-member-queries';
import { venueQuery } from '@/features/venues/venue-queries';
import { apiGet } from '@/lib/api';

const PUBLISHED_ROTA_REFRESH_MS = 30_000;

export function allRotasKey(venueId: string) {
  return ['venues', venueId, 'rotas'] as const;
}

export function forgetRotas(queryClient: QueryClient, venueId: string) {
  queryClient.removeQueries({ queryKey: allRotasKey(venueId) });
}

export function rotaQuery(venueId: string, weekStart: string) {
  return queryOptions({
    queryKey: [...allRotasKey(venueId), weekStart],
    queryFn: () => apiGet(rotaPath(venueId, weekStart), rotaSchema),
    staleTime: 'static',
    refetchInterval: (query) =>
      query.state.data?.status === rotaStatus.published ? PUBLISHED_ROTA_REFRESH_MS : false,
  });
}

export function useRotaWeek(venueId: string, weekStart: string) {
  const { data: rota } = useSuspenseQuery(rotaQuery(venueId, weekStart));
  const { data: staffMembers } = useSuspenseQuery(staffMembersQuery(venueId));
  const { data: venue } = useSuspenseQuery(venueQuery(venueId));
  return {
    status: rota.status,
    shifts: rota.shifts,
    removedShifts: rota.removedShifts,
    closedDates: rota.closedDates,
    staffMembers,
    timeZone: venue.timeZone,
    staffNotifiedBy: planAllows[venue.plan].staffNotifiedBy,
  };
}

function rotaPath(venueId: string, weekStart: string) {
  return `/api/venues/${venueId}/rotas/${weekStart}`;
}

export function shiftsPath(venueId: string, weekStart: string) {
  return `${rotaPath(venueId, weekStart)}/shifts`;
}

export function addShiftToRota(
  queryClient: QueryClient,
  venueId: string,
  weekStart: string,
  shift: Shift,
) {
  queryClient.setQueryData(rotaQuery(venueId, weekStart).queryKey, (rota) =>
    rota && { ...rota, shifts: [...rota.shifts, shift] },
  );
}

export function shiftPath(venueId: string, weekStart: string, shiftId: string) {
  return `${shiftsPath(venueId, weekStart)}/${shiftId}`;
}

export function replaceShiftInRota(
  queryClient: QueryClient,
  venueId: string,
  weekStart: string,
  shift: Shift,
) {
  queryClient.setQueryData(rotaQuery(venueId, weekStart).queryKey, (rota) =>
    rota && {
      ...rota,
      shifts: rota.shifts.map((existing) => (existing.id === shift.id ? shift : existing)),
    },
  );
}

export function removeShiftFromRota(
  queryClient: QueryClient,
  venueId: string,
  weekStart: string,
  shiftId: string,
) {
  queryClient.setQueryData(rotaQuery(venueId, weekStart).queryKey, (rota) =>
    rota && { ...rota, shifts: rota.shifts.filter((existing) => existing.id !== shiftId) },
  );
}

export function refetchRota(queryClient: QueryClient, venueId: string, weekStart: string) {
  queryClient.query({ ...rotaQuery(venueId, weekStart), staleTime: 0 }).catch(() => undefined);
}

export function publishPath(venueId: string, weekStart: string) {
  return `${rotaPath(venueId, weekStart)}/publish`;
}

export function copyLastWeekPath(venueId: string, weekStart: string) {
  return `${rotaPath(venueId, weekStart)}/copy-last-week`;
}

export function sendUpdatesPath(venueId: string, weekStart: string) {
  return `${rotaPath(venueId, weekStart)}/send-updates`;
}

export function useHasUnsentChanges(venueId: string, weekStart: string) {
  const { data: rota } = useSuspenseQuery(rotaQuery(venueId, weekStart));
  return (
    rota.status === rotaSchema.shape.status.enum.published &&
    (rota.shifts.some(({ changed }) => changed) || rota.removedShifts.length > 0)
  );
}

export function markRotaPublished(queryClient: QueryClient, venueId: string, weekStart: string) {
  queryClient.setQueryData(rotaQuery(venueId, weekStart).queryKey, (rota) =>
    rota && { ...rota, status: rotaStatus.published },
  );
}
