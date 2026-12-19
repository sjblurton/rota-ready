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

export function staffMemberPath(venueId: string, staffMemberId: string) {
  return `${staffMembersPath(venueId)}/${staffMemberId}`;
}

export function updateStaffMembers(
  queryClient: QueryClient,
  venueId: string,
  update: (staffMembers: StaffMember[]) => StaffMember[],
) {
  queryClient.setQueryData(staffMembersQuery(venueId).queryKey, (current = []) =>
    update(current).sort(byStaffMemberName),
  );
}

export function addRoleToStaffMember(
  queryClient: QueryClient,
  { venueId, staffMemberId, role }: { venueId: string; staffMemberId: string; role: StaffMemberRole },
) {
  updateStaffMembers(queryClient, venueId, (current) =>
    current.map((staffMember) =>
      staffMember.id === staffMemberId && !staffMember.roles.some(({ id }) => id === role.id)
        ? { ...staffMember, roles: [...staffMember.roles, role].sort(byRoleName) }
        : staffMember,
    ),
  );
}
