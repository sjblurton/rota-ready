import { apiErrorCode } from '@rota-ready/shared';
import { useQueryClient } from '@tanstack/react-query';
import { useRouter } from '@tanstack/react-router';
import { useEffect } from 'react';
import { landingAfterAccessLost } from '@/features/venues/utils/venue-landing/venue-landing';
import { hasErrorCode } from '@/lib/api/api';

export function useLeaveWhenAccessLost(refreshError: unknown, venueId: string) {
  const queryClient = useQueryClient();
  const router = useRouter();
  const accessLost = hasErrorCode(refreshError, apiErrorCode.not_found);

  useEffect(() => {
    if (!accessLost) return;
    landingAfterAccessLost(queryClient, venueId)
      .then((landing) => router.navigate(landing))
      .catch(() => undefined);
  }, [accessLost, queryClient, router, venueId]);

  return accessLost;
}
