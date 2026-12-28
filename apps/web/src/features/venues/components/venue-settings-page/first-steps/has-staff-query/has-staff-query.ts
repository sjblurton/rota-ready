import { queryOptions } from '@tanstack/react-query';
import { staffMembersQuery } from '@/features/staff-members/queries/staff-member-queries/staff-member-queries';

export function hasStaffQuery(venueId: string) {
  return queryOptions({
    queryKey: ['venues', venueId, 'has-staff'],
    queryFn: async ({ client }) => {
      const staffMembers = await client.query(staffMembersQuery(venueId));
      return staffMembers.length > 0;
    },
    staleTime: 0,
  });
}
