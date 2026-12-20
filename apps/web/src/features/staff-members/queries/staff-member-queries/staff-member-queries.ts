import {
  byRoleName,
  byStaffMemberName,
  staffMemberListSchema,
  type StaffMember,
  type StaffMemberRole,
} from '@rota-ready/shared';
import { queryOptions, type QueryClient } from '@tanstack/react-query';
import { apiGet } from '@/lib/api/api';

export function staffMembersQuery(venueId: string) {
  return queryOptions({
    queryKey: ['venues', venueId, 'staff-members'],
    queryFn: () => apiGet(staffMembersPath(venueId), staffMemberListSchema),
    staleTime: 'static',
  });
}

export function staffMembersPath(venueId: string) {
  return `/api/venues/${venueId}/staff-members`;
}

export type StaffMemberRef = { venueId: string; staffMemberId: string };

export function staffMemberPath({ venueId, staffMemberId }: StaffMemberRef) {
  return `${staffMembersPath(venueId)}/${staffMemberId}`;
}

export function updateStaffMembers(
  queryClient: QueryClient,
  venueId: string,
  update: (staffMembers: StaffMember[]) => StaffMember[],
) {
  queryClient.setQueryData(staffMembersQuery(venueId).queryKey, (current = []) =>
    update(current).toSorted(byStaffMemberName),
  );
}

type AddRoleToStaffMemberArguments = { venueId: string; staffMemberId: string; role: StaffMemberRole };

export function addRoleToStaffMember(
  queryClient: QueryClient,
  { venueId, staffMemberId, role }: AddRoleToStaffMemberArguments,
) {
  updateStaffMembers(queryClient, venueId, (current) =>
    current.map((staffMember) =>
      staffMember.id === staffMemberId && staffMember.roles.every(({ id }) => id !== role.id)
        ? { ...staffMember, roles: [...staffMember.roles, role].toSorted(byRoleName) }
        : staffMember,
    ),
  );
}
