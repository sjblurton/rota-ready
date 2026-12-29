import {
  apiErrorCode,
  shiftResponse,
  staffLinkPageSchema,
  staffLinkSchema,
  type StaffLink,
  type StaffLinkPage,
  type StaffLinkShift,
} from '@rota-ready/shared';
import { queryOptions, type QueryClient } from '@tanstack/react-query';
import { z } from 'zod';
import {
  staffMemberPath,
  type StaffMemberRef,
} from '@/features/staff-members/queries/staff-member-queries/staff-member-queries';
import { startedShiftOf } from './started-shift/started-shift';
import { staffAppToken } from '@/features/staff-links/utils/staff-app-token/staff-app-token';
import { forgetStaffShifts, storedStaffShifts, storeStaffShifts } from './stored-staff-shifts/stored-staff-shifts';
import { apiGet, hasErrorCode, isApiDown } from '@/lib/api/api';

const MAX_RETRIES = 3;
const REFRESH_AFTER_SAVING_LIMIT_MS = 10_000;
const STORED_SHIFTS_SHOWN_AFTER_MS = 3000;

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
    staleTime: Infinity,
    refetchOnWindowFocus: 'always',
    retry: (failureCount, error) =>
      !hasErrorCode(error, apiErrorCode.not_found) && !isApiDown(error) && failureCount < MAX_RETRIES,
  });
}

export async function loadStaffLinkPage(queryClient: QueryClient, token: string) {
  const options = staffLinkPageQuery(token);
  const isLoaded = queryClient.getQueryData(options.queryKey) !== undefined;
  const stored = isLoaded ? null : storedStaffShifts(token, new Date());
  if (stored) {
    queryClient.setQueryData(options.queryKey, stored.page, { updatedAt: stored.loadedAt });
  }
  const onThePhone = queryClient.getQueryData(options.queryKey);
  if (!onThePhone) {
    return queryClient.query(options);
  }
  const latest = queryClient.query({ ...options, ...(stored && { staleTime: 0 }) }).catch((error: unknown) => {
    if (hasErrorCode(error, apiErrorCode.not_found)) {
      throw error;
    }
    return onThePhone;
  });
  let timer: ReturnType<typeof setTimeout> | undefined;
  const whatIsOnThePhoneWillDo = new Promise<StaffLinkPage>((resolve) => {
    timer = setTimeout(() => resolve(onThePhone), STORED_SHIFTS_SHOWN_AFTER_MS);
  });
  return Promise.race([latest, whatIsOnThePhoneWillDo]).finally(() => clearTimeout(timer));
}

const staffLinkPageKeySchema = z.tuple([z.literal('staff-links'), z.string()]);

export function keepStaffShiftsOnThisPhone(queryClient: QueryClient) {
  queryClient.getQueryCache().subscribe((event) => {
    const token = staffLinkPageKeySchema.safeParse(event.query.queryKey).data?.[1];
    if (!token || event.type !== 'updated') {
      return;
    }
    const isNewData = event.action.type === 'success' || event.action.type === 'setState';
    if (isNewData && event.query.state.data !== undefined) {
      const page = staffLinkPageSchema.parse(event.query.state.data);
      storeStaffShifts({ page, loadedAt: event.query.state.dataUpdatedAt });
    }
    if (event.action.type === 'error' && hasErrorCode(event.action.error, apiErrorCode.not_found)) {
      forgetStaffShifts(token);
    }
  });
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

function patchShiftsKeepingWhenTheyLoaded(queryClient: QueryClient, token: string, update: UpdateShift) {
  const { queryKey } = staffLinkPageQuery(token);
  const page = queryClient.getQueryData(queryKey);
  if (page) {
    queryClient
      .getQueryCache()
      .find<StaffLinkPage>({ queryKey })
      ?.setState({ data: { ...page, shifts: page.shifts.map(update) } });
  }
}

async function updateStaffLinkShifts(queryClient: QueryClient, token: string, update: UpdateShift) {
  const { queryKey } = staffLinkPageQuery(token);
  const isFetchOnItsWay = queryClient.isFetching({ queryKey }) > 0;
  await queryClient.cancelQueries({ queryKey });
  patchShiftsKeepingWhenTheyLoaded(queryClient, token, update);
  if (isFetchOnItsWay) {
    void refetchStaffLinkPage(queryClient, token).catch(() => undefined);
  }
}

export function replaceStaffLinkShift(queryClient: QueryClient, token: string, shift: StaffLinkShift) {
  return updateStaffLinkShifts(queryClient, token, (existing) => (existing.id === shift.id ? shift : existing));
}

export function markStaffLinkShiftStarted(queryClient: QueryClient, token: string, shiftId: string) {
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
