import {
  feature,
  planIncludes,
  shiftNeedListSchema,
  type Plan,
  type Role,
  type ShiftNeed,
  type Weekday,
} from '@rota-ready/shared';
import { queryOptions, useSuspenseQuery, type QueryClient } from '@tanstack/react-query';
import {
  departmentPath,
  type DepartmentRef,
} from '@/features/departments/queries/department-queries/department-queries';
import { venueQuery } from '@/features/venues/queries/venue-queries/venue-queries';
import { apiGet } from '@/lib/api/api';
import { type RoleRef } from '@/features/staff-members/queries/role-queries/role-queries';

export function shiftNeedsPath({ venueId, departmentId }: DepartmentRef) {
  return `${departmentPath({ venueId, departmentId })}/shift-needs`;
}

export function shiftNeedPath(department: DepartmentRef, shiftNeedId: string) {
  return `${shiftNeedsPath(department)}/${shiftNeedId}`;
}

function allShiftNeedsKey(venueId: string) {
  return ['venues', venueId, 'shift-needs'] as const;
}

export function shiftNeedsQuery({ venueId, departmentId }: DepartmentRef) {
  return queryOptions({
    queryKey: [...allShiftNeedsKey(venueId), departmentId],
    queryFn: () => apiGet(shiftNeedsPath({ venueId, departmentId }), shiftNeedListSchema),
    staleTime: 'static',
  });
}

export function planHasShiftNeeds(venuePlan: Plan): boolean {
  return planIncludes(venuePlan, feature.shift_needs);
}

export function useVenueHasShiftNeeds(venueId: string): boolean {
  const { data: venue } = useSuspenseQuery(venueQuery(venueId));
  return planHasShiftNeeds(venue.plan);
}

export function useShiftNeedsOn(department: DepartmentRef, weekday: Weekday): ShiftNeed[] {
  const { data } = useSuspenseQuery(shiftNeedsQuery(department));
  return data.filter((shiftNeed) => shiftNeed.weekday === weekday);
}

function byWeekdayAndStart(a: ShiftNeed, b: ShiftNeed): number {
  return a.weekday - b.weekday || (a.startTime ?? '').localeCompare(b.startTime ?? '');
}

export function putInShiftNeeds(queryClient: QueryClient, department: DepartmentRef, saved: ShiftNeed) {
  queryClient.setQueryData(shiftNeedsQuery(department).queryKey, (current = []) =>
    [...current.filter((shiftNeed) => shiftNeed.id !== saved.id), saved].toSorted(byWeekdayAndStart),
  );
}

export function reloadShiftNeeds(queryClient: QueryClient, department: DepartmentRef) {
  return queryClient.query({ ...shiftNeedsQuery(department), staleTime: 0 });
}

export function removeFromShiftNeeds(queryClient: QueryClient, department: DepartmentRef, shiftNeedId: string) {
  queryClient.setQueryData(shiftNeedsQuery(department).queryKey, (current) =>
    current?.filter((shiftNeed) => shiftNeed.id !== shiftNeedId),
  );
}

function cachedShiftNeedsOfEveryDepartment(queryClient: QueryClient, venueId: string) {
  return queryClient
    .getQueriesData<ShiftNeed[]>({ queryKey: allShiftNeedsKey(venueId) })
    .flatMap(([queryKey, shiftNeeds]) => {
      const departmentId = queryKey.at(-1);
      return typeof departmentId === 'string' && shiftNeeds ? [{ departmentId, shiftNeeds }] : [];
    });
}

export function removeRoleFromShiftNeeds(queryClient: QueryClient, { venueId, roleId }: RoleRef) {
  for (const { departmentId } of cachedShiftNeedsOfEveryDepartment(queryClient, venueId)) {
    queryClient.setQueryData(shiftNeedsQuery({ venueId, departmentId }).queryKey, (current) =>
      current?.filter((shiftNeed) => shiftNeed.roleId !== roleId),
    );
  }
}

type MoveRoleShiftNeedsArguments = { venueId: string; fromRoleId: string; into: Role };

export function moveRoleShiftNeeds(
  queryClient: QueryClient,
  { venueId, fromRoleId, into }: MoveRoleShiftNeedsArguments,
) {
  const moved = cachedShiftNeedsOfEveryDepartment(queryClient, venueId)
    .flatMap(({ shiftNeeds }) => shiftNeeds)
    .filter((shiftNeed) => shiftNeed.roleId === fromRoleId)
    .map((shiftNeed) => ({ ...shiftNeed, roleId: into.id }));
  removeRoleFromShiftNeeds(queryClient, { venueId, roleId: fromRoleId });
  for (const shiftNeed of moved) {
    putInShiftNeeds(queryClient, { venueId, departmentId: into.departmentId }, shiftNeed);
  }
}
