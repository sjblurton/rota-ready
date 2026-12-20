import { byRoleName, roleListSchema, type Role, type Rota } from '@rota-ready/shared';
import { queryOptions, type QueryClient } from '@tanstack/react-query';
import { allRotasKey } from '@/features/rota/queries/rota-queries/rota-queries';
import { staffMembersQuery } from '@/features/staff-members/queries/staff-member-queries/staff-member-queries';
import { apiGet } from '@/lib/api/api';

export function rolesPath(venueId: string) {
  return `/api/venues/${venueId}/roles`;
}

export type RoleRef = { venueId: string; roleId: string };

export function rolePath({ venueId, roleId }: RoleRef) {
  return `${rolesPath(venueId)}/${roleId}`;
}

export function rolesQuery(venueId: string) {
  return queryOptions({
    queryKey: ['venues', venueId, 'roles'],
    queryFn: () => apiGet(rolesPath(venueId), roleListSchema),
    staleTime: 'static',
  });
}

export function addToRoles(queryClient: QueryClient, venueId: string, role: Role) {
  queryClient.setQueryData(rolesQuery(venueId).queryKey, (current = []) => [...current, role].toSorted(byRoleName));
}

export function removeRoleEverywhere(queryClient: QueryClient, { venueId, roleId }: RoleRef) {
  queryClient.setQueryData(rolesQuery(venueId).queryKey, (current) => current?.filter((role) => role.id !== roleId));
  queryClient.setQueryData(staffMembersQuery(venueId).queryKey, (current) =>
    current?.map((staffMember) => ({
      ...staffMember,
      roles: staffMember.roles.filter((role) => role.id !== roleId),
    })),
  );
}

type ReplaceRoleEverywhereArguments = { venueId: string; replacedId: string; replacement: Role };

export function replaceRoleEverywhere(
  queryClient: QueryClient,
  { venueId, replacedId, replacement }: ReplaceRoleEverywhereArguments,
) {
  queryClient.setQueryData(
    rolesQuery(venueId).queryKey,
    (current) =>
      current &&
      [...current.filter((role) => role.id !== replacedId && role.id !== replacement.id), replacement].toSorted(
        byRoleName,
      ),
  );
  queryClient.setQueryData(staffMembersQuery(venueId).queryKey, (current) =>
    current?.map((staffMember) => {
      const hasReplacedRole = staffMember.roles.some((role) => role.id === replacedId);
      return {
        ...staffMember,
        usualRole: staffMember.usualRole.id === replacedId ? replacement : staffMember.usualRole,
        roles: hasReplacedRole
          ? [
              ...staffMember.roles.filter((role) => role.id !== replacedId && role.id !== replacement.id),
              replacement,
            ].toSorted(byRoleName)
          : staffMember.roles,
      };
    }),
  );
  queryClient.setQueriesData<Rota>(
    { queryKey: allRotasKey(venueId) },
    (rota) =>
      rota && {
        ...rota,
        shifts: rota.shifts.map((shift) =>
          shift.roleId === replacedId ? { ...shift, roleId: replacement.id, role: replacement.name } : shift,
        ),
      },
  );
}
