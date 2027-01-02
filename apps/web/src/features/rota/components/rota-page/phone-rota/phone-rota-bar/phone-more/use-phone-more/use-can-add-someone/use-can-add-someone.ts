import { memberRole } from '@rota-ready/shared';
import { useSuspenseQuery } from '@tanstack/react-query';
import { useRotaWeek, type RotaRef } from '@/features/rota/queries/rota-queries/rota-queries';
import { rolesQuery } from '@/features/staff-members/queries/role-queries/role-queries';
import { isAtStaffMemberLimit } from '@/features/staff-members/utils/is-at-staff-member-limit/is-at-staff-member-limit';
import { venueQuery } from '@/features/venues/queries/venue-queries/venue-queries';

export function useCanAddSomeone(rotaRef: RotaRef) {
  const { staffMembers, staffMembersOnRota } = useRotaWeek(rotaRef);
  const { data: venue } = useSuspenseQuery(venueQuery(rotaRef.venueId));
  const { data: roles } = useSuspenseQuery(rolesQuery(rotaRef.venueId));
  const hasRoleHere = roles.some(({ departmentId }) => departmentId === rotaRef.departmentId);
  const isSomeoneOffRota = staffMembers.length > staffMembersOnRota.length;
  const canAddNew = venue.memberRole === memberRole.owner && !isAtStaffMemberLimit(staffMembers, venue.plan);
  return (hasRoleHere && isSomeoneOffRota) || canAddNew;
}
