import {
  apiErrorCode,
  shiftResponse,
  staffLinkPageSchema,
  staffLinkRotaSchema,
  staffLinkSchema,
  type StaffLink,
  type StaffLinkRotaRef,
  type StaffLinkShift,
} from '@rota-ready/shared';
import { queryOptions, type QueryClient } from '@tanstack/react-query';
import {
  staffMemberPath,
  type StaffMemberRef,
} from '@/features/staff-members/queries/staff-member-queries/staff-member-queries';
import type { WholeRotaSearch } from '@/features/staff-links/schemas/whole-rota-search-schema/whole-rota-search-schema';
import { shownRotaOf } from '@/features/staff-links/utils/shown-rota/shown-rota';
import { staffAppToken } from '@/features/staff-links/utils/staff-app-token/staff-app-token';
import { apiGet, hasErrorCode, isApiDown } from '@/lib/api/api';

const MAX_RETRIES = 3;
const REFRESH_AFTER_SAVING_LIMIT_MS = 10_000;
const ROTA_FRESH_FOR_MS = 10_000;

export function staffLinkPath({ venueId, staffMemberId }: StaffMemberRef) {
  return `${staffMemberPath({ venueId, staffMemberId })}/staff-link`;
}

export function staffLinkQuery({ venueId, staffMemberId }: StaffMemberRef) {
  return queryOptions({
    queryKey: ['venues', venueId, 'staff-members', staffMemberId, 'staff-link'],
    queryFn: () => apiGet(staffLinkPath({ venueId, staffMemberId }), staffLinkSchema),
  });
}

type SetStaffLinkArguments = { venueId: string; staffMemberId: string; staffLink: StaffLink };

export async function setStaffLink(
  queryClient: QueryClient,
  { venueId, staffMemberId, staffLink }: SetStaffLinkArguments,
) {
  const { queryKey } = staffLinkQuery({ venueId, staffMemberId });
  await queryClient.cancelQueries({ queryKey });
  queryClient.setQueryData(queryKey, staffLink);
}

export function staffLinkUrl(token: string) {
  return new URL(`/s/${token}`, location.origin).href;
}

function staffLinkPagePath(token: string) {
  return `/api/staff-links/${encodeURIComponent(token)}`;
}

function retryStaffLink(failureCount: number, error: Error) {
  return !hasErrorCode(error, apiErrorCode.not_found) && !isApiDown(error) && failureCount < MAX_RETRIES;
}

export function staffLinkPageQuery(token: string) {
  return queryOptions({
    queryKey: ['staff-links', token],
    queryFn: () => apiGet(staffLinkPagePath(token), staffLinkPageSchema),
    staleTime: Infinity,
    refetchOnWindowFocus: 'always',
    retry: retryStaffLink,
  });
}

async function refreshPageWhenRotaNotFound(queryClient: QueryClient, token: string, error: unknown): Promise<never> {
  if (hasErrorCode(error, apiErrorCode.not_found)) {
    await refetchStaffLinkPage(queryClient, token).catch(() => undefined);
  }
  throw error;
}

export function staffLinkRotaQuery(token: string, { departmentId, weekStart }: StaffLinkRotaRef) {
  return queryOptions({
    queryKey: ['staff-link-rotas', token, departmentId, weekStart],
    queryFn: ({ client }) =>
      apiGet(`${staffLinkPagePath(token)}/departments/${departmentId}/rotas/${weekStart}`, staffLinkRotaSchema).catch(
        (error: unknown) => refreshPageWhenRotaNotFound(client, token, error),
      ),
    staleTime: ROTA_FRESH_FOR_MS,
    refetchOnWindowFocus: 'always',
    retry: retryStaffLink,
    retryOnMount: false,
  });
}

type LoadWholeRotaArguments = { token: string; search: WholeRotaSearch };

export async function loadWholeRota(queryClient: QueryClient, { token, search }: LoadWholeRotaArguments) {
  const page = await queryClient.query({ ...staffLinkPageQuery(token), staleTime: 0 });
  if (page.wholeRota) {
    const rota = staffLinkRotaQuery(token, shownRotaOf(page.wholeRota, search));
    await queryClient.query(rota).catch(() => undefined);
  }
  return page;
}

export function staffAppTokenQuery(staffMemberId: string) {
  return queryOptions({
    queryKey: ['staff-app-token', staffMemberId],
    queryFn: () => staffAppToken(staffMemberId),
    staleTime: Infinity,
    refetchOnWindowFocus: 'always',
  });
}

export type ShiftRef = { token: string; shiftId: string };

export function coverRequestPath({ token, shiftId }: ShiftRef) {
  return `${staffLinkPagePath(token)}/shifts/${shiftId}/cover-request`;
}

export function seenShiftsPath(token: string) {
  return `${staffLinkPagePath(token)}/confirm-shifts`;
}

type UpdateShift = (shift: StaffLinkShift) => StaffLinkShift;

async function updateStaffLinkShifts(queryClient: QueryClient, token: string, update: UpdateShift) {
  const { queryKey } = staffLinkPageQuery(token);
  const isFetchOnItsWay = queryClient.isFetching({ queryKey }) > 0;
  await queryClient.cancelQueries({ queryKey });
  queryClient.setQueryData(queryKey, (page) => page && { ...page, shifts: page.shifts.map(update) });
  if (isFetchOnItsWay) {
    void refetchStaffLinkPage(queryClient, token).catch(() => undefined);
  }
}

export function replaceStaffLinkShift(queryClient: QueryClient, token: string, shift: StaffLinkShift) {
  return updateStaffLinkShifts(queryClient, token, (existing) => (existing.id === shift.id ? shift : existing));
}

function startedShiftOf({ coverRequest, ...shift }: StaffLinkShift): StaffLinkShift {
  return { ...shift, started: true, ...(coverRequest && { response: shiftResponse.confirmed }) };
}

type MarkStaffLinkShiftStartedArguments = { token: string; shiftId: string };

export function markStaffLinkShiftStarted(
  queryClient: QueryClient,
  { token, shiftId }: MarkStaffLinkShiftStartedArguments,
) {
  return updateStaffLinkShifts(queryClient, token, (shift) => (shift.id === shiftId ? startedShiftOf(shift) : shift));
}

export function markStaffLinkShiftsSeen(queryClient: QueryClient, token: string, shiftIds: string[]) {
  return updateStaffLinkShifts(queryClient, token, (shift) =>
    shiftIds.includes(shift.id) ? { ...shift, response: shiftResponse.confirmed, previous: null } : shift,
  );
}

export function refetchStaffLinkPage(queryClient: QueryClient, token: string) {
  const { queryKey, queryFn } = staffLinkPageQuery(token);
  if (typeof queryFn !== 'function') {
    return Promise.resolve();
  }
  const options = queryClient.defaultQueryOptions({ queryKey, queryFn, retry: false });
  return queryClient.getQueryCache().build(queryClient, options).fetch(options, { cancelRefetch: true });
}

export function refreshHeldStaffLinkPage(queryClient: QueryClient, token: string) {
  const held = queryClient.getQueryState(staffLinkPageQuery(token).queryKey);
  if (held?.data && !held.isInvalidated) {
    void refetchStaffLinkPage(queryClient, token).catch(() => undefined);
  }
}

export async function refetchStaffLinkPageInTime(queryClient: QueryClient, token: string) {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const ranOutOfTime = new Promise<false>((resolve) => {
    timer = setTimeout(() => resolve(false), REFRESH_AFTER_SAVING_LIMIT_MS);
  });
  const refetched = refetchStaffLinkPage(queryClient, token).then(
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
