import { useQuery } from '@tanstack/react-query';
import { useRouter } from '@tanstack/react-router';
import { useEffect } from 'react';
import { refreshingDepartmentsQuery } from '@/features/departments/queries/department-queries/department-queries';

export function useLeaveWhenAccessGiven(venueId: string) {
  const router = useRouter();
  const { data: departments } = useQuery(refreshingDepartmentsQuery(venueId));
  const accessGiven = (departments?.length ?? 0) > 0;

  useEffect(() => {
    if (accessGiven) void router.navigate({ to: '/venues/$venueId/rota', params: { venueId } });
  }, [accessGiven, router, venueId]);
}
