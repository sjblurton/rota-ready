import {
  apiErrorCode,
  shiftResponse,
  staffLinkPageSchema,
  staffLinkSchema,
  type StaffLink,
  type StaffLinkShift,
} from '@rota-ready/shared';
import { queryOptions, type QueryClient } from '@tanstack/react-query';
import {
  staffMemberPath,
  type StaffMemberRef,
} from '@/features/staff-members/queries/staff-member-queries/staff-member-queries';
import { apiGet, hasErrorCode, isApiDown } from '@/lib/api/api';

const MAX_RETRIES = 3;
const REFRESH_AFTER_SAVING_LIMIT_MS = 10_000;

export function staffLinkPath({ venueId, staffMemberId }: StaffMemberRef) {
  return `${staffMemberPath({ venueId, staffMemberId })}/staff-link`;
}

export function staffLinkQuery({ venueId, staffMemberId }: StaffMemberRef) {
  return queryOptions({
    queryKey: ['venues', venueId, 'staff-members', staffMemberId, 'staff-link'],
    queryFn: () => apiGet(staffLinkPath({ venueId, staffMemberId }), staffLinkSchema),
    staleTime: 'static',
  });
}

type SetStaffLinkArguments = { venueId: string; staffMemberId: string; staffLink: StaffLink };

export function setStaffLink(queryClient: QueryClient, { venueId, staffMemberId, staffLink }: SetStaffLinkArguments) {
  queryClient.setQueryData(staffLinkQuery({ venueId, staffMemberId }).queryKey, staffLink);
}

export function staffLinkUrl(token: string) {
  return new URL(`/s/${token}`, location.origin).href;
}

function staffLinkPagePath(token: string) {
  return `/api/staff-links/${encodeURIComponent(token)}`;
}

export function staffLinkPageQuery(token: string) {
  return queryOptions({
    queryKey: ['staff-links', token],
    queryFn: () => apiGet(staffLinkPagePath(token), staffLinkPageSchema),
    staleTime: 'static',
    retry: (failureCount, error) =>
      !hasErrorCode(error, apiErrorCode.not_found) && !isApiDown(error) && failureCount < MAX_RETRIES,
  });
}

export type ShiftResponseRef = { token: string; shiftId: string };

export function shiftResponsePath({ token, shiftId }: ShiftResponseRef) {
  return `${staffLinkPagePath(token)}/shifts/${shiftId}/response`;
}

export function confirmShiftsPath(token: string) {
  return `${staffLinkPagePath(token)}/confirm-shifts`;
}

export function replaceStaffLinkShift(queryClient: QueryClient, token: string, shift: StaffLinkShift) {
  queryClient.setQueryData(
    staffLinkPageQuery(token).queryKey,
    (page) =>
      page && {
        ...page,
        shifts: page.shifts.map((existing) => (existing.id === shift.id ? shift : existing)),
      },
  );
}

export function markStaffLinkShiftsConfirmed(queryClient: QueryClient, token: string, shiftIds: string[]) {
  queryClient.setQueryData(
    staffLinkPageQuery(token).queryKey,
    (page) =>
      page && {
        ...page,
        shifts: page.shifts.map((shift) =>
          shiftIds.includes(shift.id)
            ? { ...shift, response: shiftResponse.confirmed, declineReason: null, previous: null }
            : shift,
        ),
      },
  );
}

type RefetchStaffLinkPageOptions = { failWhenOffline?: boolean };

export function refetchStaffLinkPage(
  queryClient: QueryClient,
  token: string,
  { failWhenOffline = false }: RefetchStaffLinkPageOptions = {},
) {
  const { queryKey, queryFn } = staffLinkPageQuery(token);
  if (typeof queryFn !== 'function') {
    return Promise.resolve();
  }
  const options = {
    queryKey,
    queryFn,
    retry: false,
    ...(failWhenOffline && { networkMode: 'always' as const }),
  };
  return queryClient.getQueryCache().build(queryClient, options).fetch(options, { cancelRefetch: true });
}

export async function refetchStaffLinkPageInTime(queryClient: QueryClient, token: string) {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const ranOutOfTime = new Promise<false>((resolve) => {
    timer = setTimeout(() => resolve(false), REFRESH_AFTER_SAVING_LIMIT_MS);
  });
  const refetched = refetchStaffLinkPage(queryClient, token, { failWhenOffline: true }).then(
    () => true,
    () => false,
  );
  const refreshed = await Promise.race([refetched, ranOutOfTime]);
  clearTimeout(timer);
  if (!refreshed) {
    await queryClient.cancelQueries({ queryKey: staffLinkPageQuery(token).queryKey });
  }
  return refreshed;
}

export function resetStaffLinkPage(queryClient: QueryClient, token: string) {
  return queryClient.resetQueries({ queryKey: staffLinkPageQuery(token).queryKey });
}
