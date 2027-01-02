import {
  draftAllowanceSchema,
  minutesWorked,
  memberRole,
  planAllows,
  rotaSchema,
  rotaViewSchema,
  rotaStatusesSchema,
  rotaStatus,
  receivedShiftNeedShortfallListSchema,
  type Role,
  type Rota,
  type Shift,
  type StaffMember,
} from '@rota-ready/shared';
import {
  hashKey,
  queryOptions,
  useSuspenseQuery,
  type QueryClient,
  type Query,
  type QueryCache,
} from '@tanstack/react-query';
import { refreshDaysWorked } from '@/features/rota/queries/days-worked-queries/days-worked-queries';
import { refreshRecentShiftTimes } from '@/features/rota/queries/recent-shift-times-queries/recent-shift-times-queries';
import {
  markShiftChangedHere,
  markShiftDeletedHere,
  rotaWithOpenFormsInPlace,
  useHeldShiftForms,
  withStaffMembersOfForms,
} from '@/features/rota/hooks/shift-forms/shift-forms';
import { rolesQuery } from '@/features/staff-members/queries/role-queries/role-queries';
import { staffMembersQuery } from '@/features/staff-members/queries/staff-member-queries/staff-member-queries';
import { venueQuery } from '@/features/venues/queries/venue-queries/venue-queries';
import { apiGet, retryUnlessNotFound } from '@/lib/api/api';

const ROTA_REFRESH_MS = 30_000;
const JUST_FETCHED_MS = 2000;

export interface RotaRef {
  venueId: string;
  departmentId: string;
  weekStart: string;
}

export function allRotasKey(venueId: string) {
  return ['venues', venueId, 'rotas'] as const;
}

export function allRestBeforeSavingKey(venueId: string) {
  return ['venues', venueId, 'rest-before-saving'] as const;
}

function allShortfallsKey(venueId: string) {
  return ['venues', venueId, 'draft-shortfalls'] as const;
}

function refreshShiftHistory(queryClient: QueryClient, venueId: string) {
  refreshDaysWorked(queryClient, venueId);
  refreshRecentShiftTimes(queryClient, venueId);
  void queryClient.invalidateQueries({ queryKey: allRestBeforeSavingKey(venueId) });
  void queryClient.invalidateQueries({ queryKey: allShortfallsKey(venueId) });
}

function refreshOrForgetQuery(cache: QueryCache, query: Query) {
  const isAnsweringNow = query.state.fetchStatus === 'fetching';
  if (isAnsweringNow && (query.state.data === undefined || !query.isActive())) {
    query
      .fetch()
      .catch(() => undefined)
      .then(() => query.fetch(undefined, { cancelRefetch: true }))
      .catch(() => undefined);
    return;
  }
  if (query.isActive()) {
    query.fetch(undefined, { cancelRefetch: true }).catch(() => undefined);
    return;
  }
  if (!isAnsweringNow) {
    cache.remove(query);
  }
}

type RefreshOrForgetArguments = { venueId: string; keep?: string };

function refreshOrForget(queryClient: QueryClient, { venueId, keep }: RefreshOrForgetArguments) {
  refreshShiftHistory(queryClient, venueId);
  const cache = queryClient.getQueryCache();
  const rotaQueries = cache.findAll({ queryKey: allRotasKey(venueId) });
  for (const query of rotaQueries) {
    if (query.queryHash !== keep) {
      refreshOrForgetQuery(cache, query);
    }
  }
}

export function forgetRotas(queryClient: QueryClient, venueId: string) {
  refreshOrForget(queryClient, { venueId });
}

export function rotaQuery({ venueId, departmentId, weekStart }: RotaRef) {
  return queryOptions({
    queryKey: [...allRotasKey(venueId), departmentId, weekStart],
    queryFn: async ({ client, queryKey }) => {
      for (;;) {
        const cachedBefore = client.getQueryData(queryKey);
        const answer = await apiGet(rotaPath({ venueId, departmentId, weekStart }), rotaSchema);
        const cachedAfter = client.getQueryData(queryKey);
        if (cachedAfter === undefined || cachedAfter === cachedBefore) {
          return answer;
        }
      }
    },
    staleTime: 'static',
  });
}

export function publishedRotaQuery({ venueId, departmentId, weekStart }: RotaRef) {
  return queryOptions({
    queryKey: [...allRotasKey(venueId), 'published', departmentId, weekStart],
    queryFn: () =>
      apiGet(`/api/venues/${venueId}/departments/${departmentId}/published-rotas/${weekStart}`, rotaViewSchema),
    staleTime: JUST_FETCHED_MS,
  });
}

export function refreshingPublishedRotaQuery(rotaRef: RotaRef) {
  return queryOptions({
    ...publishedRotaQuery(rotaRef),
    refetchInterval: ROTA_REFRESH_MS,
    retry: retryUnlessNotFound,
  });
}

export function pollingRotaQuery(rotaRef: RotaRef) {
  return queryOptions({
    ...rotaQuery(rotaRef),
    staleTime: JUST_FETCHED_MS,
    refetchInterval: ROTA_REFRESH_MS,
  });
}

function setRota(queryClient: QueryClient, rotaRef: RotaRef, update: (rota: Rota) => Rota) {
  queryClient.setQueryData(rotaQuery(rotaRef).queryKey, (rota) => rota && update(rota));
  refreshShiftHistory(queryClient, rotaRef.venueId);
}

export type WeekRef = { venueId: string; weekStart: string };

export function rotaStatusesQuery({ venueId, weekStart }: WeekRef) {
  return queryOptions({
    queryKey: ['venues', venueId, 'rota-statuses', weekStart],
    queryFn: () => apiGet(`/api/venues/${venueId}/rotas/${weekStart}/statuses`, rotaStatusesSchema),
    staleTime: 'static',
  });
}

export function refreshingRotaStatusesQuery({ venueId, weekStart }: WeekRef) {
  return queryOptions({
    ...rotaStatusesQuery({ venueId, weekStart }),
    staleTime: JUST_FETCHED_MS,
    refetchInterval: ROTA_REFRESH_MS,
    retry: retryUnlessNotFound,
  });
}

export function useShownRota(rotaRef: RotaRef) {
  const { data: rota } = useSuspenseQuery(rotaQuery(rotaRef));
  return rotaWithOpenFormsInPlace(rota, useHeldShiftForms(rotaRef));
}

interface StaffOfDepartmentArguments {
  staffMembers: StaffMember[];
  roles: Role[];
  departmentId: string;
  onRota: Set<string>;
}

function staffOfDepartment({ staffMembers, roles, departmentId, onRota }: StaffOfDepartmentArguments) {
  const ofDepartment = new Set(roles.filter((role) => role.departmentId === departmentId).map(({ id }) => id));
  return staffMembers.filter(
    ({ id, roles: theirs }) => onRota.has(id) || theirs.some((role) => ofDepartment.has(role.id)),
  );
}

export function useRotaWeek(rotaRef: RotaRef) {
  const rota = useShownRota(rotaRef);
  const { data: listed } = useSuspenseQuery(staffMembersQuery(rotaRef.venueId));
  const { data: venue } = useSuspenseQuery(venueQuery(rotaRef.venueId));
  const { data: roles } = useSuspenseQuery(rolesQuery(rotaRef.venueId));
  const onRota = new Set(rota.rows.map(({ staffMemberId }) => staffMemberId));
  const withRemovedShifts = new Set(rota.removedShifts.map(({ staffMemberId }) => staffMemberId));
  const usable =
    venue.memberRole === memberRole.manager
      ? staffOfDepartment({ staffMembers: listed, roles, departmentId: rotaRef.departmentId, onRota })
      : listed;
  const heldForms = useHeldShiftForms(rotaRef);
  const staffMembers = withStaffMembersOfForms(usable, heldForms);
  const knownStaffMembers = withStaffMembersOfForms(listed, heldForms);
  const staffMembersOnRota = staffMembers.filter(({ id }) => onRota.has(id));
  const staffMembersRemovedFromRota = knownStaffMembers.filter(
    ({ id }) => !onRota.has(id) && withRemovedShifts.has(id),
  );
  return {
    status: rota.status,
    rows: [...staffMembersOnRota, ...staffMembersRemovedFromRota],
    staffMembersOnRota,
    staffMembersRemovedFromRota,
    shifts: rota.shifts,
    removedShifts: rota.removedShifts,
    otherDepartmentShifts: rota.otherDepartmentShifts,
    closedDates: rota.closedDates,
    bankHolidays: rota.bankHolidays,
    specialDays: rota.specialDays,
    restWarnings: rota.restWarnings,
    hours: rota.hours,
    maximumHoursWarnings: rota.maximumHoursWarnings,
    unavailableWarnings: rota.unavailableWarnings,
    unavailable: rota.unavailable,
    closes: rota.closes,
    staffMembers,
    knownStaffMembers,
    timeZone: venue.timeZone,
    staffNotifiedBy: planAllows[venue.plan].staffNotifiedBy,
  };
}

export function rotaPath({ venueId, departmentId, weekStart }: RotaRef) {
  return `/api/venues/${venueId}/departments/${departmentId}/rotas/${weekStart}`;
}

export function shiftsPath(rotaRef: RotaRef) {
  return `${rotaPath(rotaRef)}/shifts`;
}

export function shiftDaysPath(rotaRef: RotaRef) {
  return `${rotaPath(rotaRef)}/shift-days`;
}

export function rowsPath(rotaRef: RotaRef) {
  return `${rotaPath(rotaRef)}/rows`;
}

export function rowPath(rotaRef: RotaRef, staffMemberId: string) {
  return `${rowsPath(rotaRef)}/${staffMemberId}`;
}

export function hasGridRows(rota: Rota) {
  return rota.rows.length > 0 || rota.removedShifts.length > 0;
}

export function removeRowFromRota(queryClient: QueryClient, rotaRef: RotaRef, staffMemberId: string) {
  setRota(queryClient, rotaRef, (rota) => ({
    ...withShifts(
      rota,
      rota.shifts.filter((shift) => shift.staffMemberId !== staffMemberId),
    ),
    rows: rota.rows.filter((row) => row.staffMemberId !== staffMemberId),
  }));
}

function withRow(rota: Rota, staffMemberId: string): Rota {
  if (rota.rows.some((row) => row.staffMemberId === staffMemberId)) {
    return rota;
  }
  return { ...rota, rows: [...rota.rows, { staffMemberId }] };
}

export function addRowToRota(queryClient: QueryClient, rotaRef: RotaRef, staffMemberId: string) {
  setRota(queryClient, rotaRef, (rota) => withRow(rota, staffMemberId));
}

function refreshOrForgetRota(queryClient: QueryClient, rotaRef: RotaRef) {
  const { queryKey } = rotaQuery(rotaRef);
  const cache = queryClient.getQueryCache();
  const rota = cache.find({ queryKey, exact: true });
  if (rota) {
    refreshOrForgetQuery(cache, rota);
  }
}

export function addShiftToRota(queryClient: QueryClient, rotaRef: RotaRef, shift: Shift) {
  if (shift.departmentId !== rotaRef.departmentId) {
    refreshOrForgetRota(queryClient, { ...rotaRef, departmentId: shift.departmentId });
    refreshShiftHistory(queryClient, rotaRef.venueId);
    return;
  }
  setRota(queryClient, rotaRef, (rota) => {
    const shifts = rota.shifts.some((existing) => existing.id === shift.id)
      ? rota.shifts.map((existing) => (existing.id === shift.id ? shift : existing))
      : [...rota.shifts, shift];
    return withShifts(withRow(rota, shift.staffMemberId), shifts);
  });
}

function minutesByStaffMember(shifts: Shift[]) {
  const minutes = new Map<string, number>();
  for (const shift of shifts) {
    minutes.set(shift.staffMemberId, (minutes.get(shift.staffMemberId) ?? 0) + minutesOf(shift));
  }
  return minutes;
}

function withShifts(rota: Rota, shifts: Shift[]): Rota {
  const before = minutesByStaffMember(rota.shifts);
  const after = minutesByStaffMember(shifts);
  return {
    ...rota,
    shifts,
    hours: rota.hours.map((each) => ({
      ...each,
      workedMinutes: each.workedMinutes - (before.get(each.staffMemberId) ?? 0) + (after.get(each.staffMemberId) ?? 0),
    })),
  };
}

function minutesOf({ startsAt, endsAt }: Pick<Shift, 'startsAt' | 'endsAt'>) {
  return minutesWorked([{ startsAt: new Date(startsAt), endsAt: new Date(endsAt) }]);
}

export function shiftPath(rotaRef: RotaRef, shiftId: string) {
  return `${shiftsPath(rotaRef)}/${shiftId}`;
}

export function replaceShiftInRota(queryClient: QueryClient, rotaRef: RotaRef, shift: Shift) {
  markShiftChangedHere(shift);
  setRota(queryClient, rotaRef, (rota) =>
    withShifts(
      withRow(rota, shift.staffMemberId),
      rota.shifts.map((existing) => (existing.id === shift.id ? shift : existing)),
    ),
  );
}

type FetchShiftNowArguments = { rotaRef: RotaRef; shiftId: string };

export async function fetchShiftNow({ rotaRef, shiftId }: FetchShiftNowArguments) {
  const rota = await apiGet(rotaPath(rotaRef), rotaSchema);
  return rota.shifts.find((shift) => shift.id === shiftId);
}

export function removeShiftFromRota(queryClient: QueryClient, rotaRef: RotaRef, shift: Shift) {
  markShiftDeletedHere(shift);
  dropShifts(queryClient, rotaRef, [shift.id]);
}

export function removeShiftsFromRota(queryClient: QueryClient, rotaRef: RotaRef, shiftIds: string[]) {
  const shown = queryClient.getQueryData(rotaQuery(rotaRef).queryKey)?.shifts ?? [];
  const removed = shown.filter(({ id }) => shiftIds.includes(id));
  for (const shift of removed) {
    markShiftDeletedHere(shift);
  }
  dropShifts(queryClient, rotaRef, shiftIds);
}

function dropShifts(queryClient: QueryClient, rotaRef: RotaRef, shiftIds: string[]) {
  setRota(queryClient, rotaRef, (rota) =>
    withShifts(
      rota,
      rota.shifts.filter((existing) => !shiftIds.includes(existing.id)),
    ),
  );
}

export function refetchRota(queryClient: QueryClient, rotaRef: RotaRef) {
  refreshShiftHistory(queryClient, rotaRef.venueId);
  const { queryKey, queryFn } = rotaQuery(rotaRef);
  if (typeof queryFn !== 'function') {
    return;
  }
  const options = queryClient.defaultQueryOptions({ queryKey, queryFn });
  queryClient
    .getQueryCache()
    .build(queryClient, options)
    .fetch(options, { cancelRefetch: true })
    .catch(() => undefined);
}

export function forgetOtherRotas(queryClient: QueryClient, rotaRef: RotaRef) {
  refreshOrForget(queryClient, { venueId: rotaRef.venueId, keep: hashKey(rotaQuery(rotaRef).queryKey) });
}

export function forgetRota(queryClient: QueryClient, rotaRef: RotaRef) {
  refreshShiftHistory(queryClient, rotaRef.venueId);
  const query = queryClient.getQueryCache().find({ queryKey: rotaQuery(rotaRef).queryKey, exact: true });
  if (!query) {
    return;
  }
  if (query.state.fetchStatus !== 'fetching') {
    query.reset();
    return;
  }
  query
    .fetch()
    .catch(() => undefined)
    .then(() => query.fetch(undefined, { cancelRefetch: true }))
    .catch(() => undefined);
}

export function refetchOrForgetRota(queryClient: QueryClient, rotaRef: RotaRef) {
  const query = queryClient.getQueryCache().find({ queryKey: rotaQuery(rotaRef).queryKey, exact: true });
  if (query?.isActive()) {
    refetchRotaAfterShiftsChange(queryClient, rotaRef);
    return;
  }
  forgetOtherRotas(queryClient, rotaRef);
  forgetRota(queryClient, rotaRef);
}

export function refetchRotaAfterShiftsChange(queryClient: QueryClient, rotaRef: RotaRef) {
  forgetOtherRotas(queryClient, rotaRef);
  refetchRota(queryClient, rotaRef);
}

export function publishPath(rotaRef: RotaRef) {
  return `${rotaPath(rotaRef)}/publish`;
}

export function copyLastWeekPath(rotaRef: RotaRef) {
  return `${rotaPath(rotaRef)}/copy-last-week`;
}

export function draftPath(rotaRef: RotaRef) {
  return `${rotaPath(rotaRef)}/draft`;
}

export function draftAllowanceQuery({ venueId, departmentId, weekStart }: RotaRef) {
  return queryOptions({
    queryKey: ['venues', venueId, 'draft-allowance', departmentId, weekStart],
    queryFn: () => apiGet(draftPath({ venueId, departmentId, weekStart }), draftAllowanceSchema),
    staleTime: 'static',
  });
}

export function refetchDraftAllowance(queryClient: QueryClient, rotaRef: RotaRef) {
  queryClient.query({ ...draftAllowanceQuery(rotaRef), staleTime: 0 }).catch(() => undefined);
}

export function draftShortfallsQuery({ venueId, departmentId, weekStart }: RotaRef) {
  return queryOptions({
    queryKey: [...allShortfallsKey(venueId), departmentId, weekStart],
    queryFn: () =>
      apiGet(
        `${rotaPath({ venueId, departmentId, weekStart })}/shift-need-shortfalls`,
        receivedShiftNeedShortfallListSchema,
      ),
    staleTime: 0,
    retry: false,
    networkMode: 'always',
  });
}

export function sendUpdatesPath(rotaRef: RotaRef) {
  return `${rotaPath(rotaRef)}/send-updates`;
}

export function discardChangesPath(rotaRef: RotaRef) {
  return `${rotaPath(rotaRef)}/discard-changes`;
}

export function useHasUnsentChanges(rotaRef: RotaRef) {
  const { data: rota } = useSuspenseQuery(rotaQuery(rotaRef));
  return (
    rota.status === rotaSchema.shape.status.enum.published &&
    (rota.shifts.some(({ changed }) => changed) || rota.removedShifts.length > 0)
  );
}

export async function markRotaPublished(queryClient: QueryClient, rotaRef: RotaRef) {
  const statusesKey = rotaStatusesQuery({ venueId: rotaRef.venueId, weekStart: rotaRef.weekStart }).queryKey;
  await queryClient.cancelQueries({ queryKey: statusesKey, exact: true });
  setRota(queryClient, rotaRef, (rota) => ({ ...rota, status: rotaStatus.published }));
  queryClient.setQueryData(statusesKey, (statuses) =>
    statuses?.map((each) =>
      each.departmentId === rotaRef.departmentId ? { ...each, status: rotaStatus.published } : each,
    ),
  );
}
