import { ROLE_LIMIT } from '@rota-ready/shared';
import { useSuspenseQuery } from '@tanstack/react-query';
import { rolesQuery } from '@/features/staff-members/queries/role-queries/role-queries';

export function useIsRoleListFull(venueId: string) {
  const { data: roles } = useSuspenseQuery(rolesQuery(venueId));
  return roles.length >= ROLE_LIMIT;
}
