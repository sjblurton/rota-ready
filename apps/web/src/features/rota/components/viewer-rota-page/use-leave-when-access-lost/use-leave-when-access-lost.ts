import { apiErrorCode } from '@rota-ready/shared';
import { useQueryClient, useSuspenseQuery } from '@tanstack/react-query';
import { useRouter } from '@tanstack/react-router';
import { useEffect, useState } from 'react';
import { refreshingDepartmentsQuery } from '@/features/departments/queries/department-queries/department-queries';
import type { RotaRef } from '@/features/rota/queries/rota-queries/rota-queries';
import { landingAfterAccessLost } from '@/features/venues/utils/venue-landing/venue-landing';
import { hasErrorCode } from '@/lib/api/api';

function useAccessLost(rotaError: unknown, { venueId }: RotaRef) {
  const { error: departmentsError } = useSuspenseQuery(refreshingDepartmentsQuery(venueId));
  return hasErrorCode(rotaError, apiErrorCode.not_found) || hasErrorCode(departmentsError, apiErrorCode.not_found);
}

function useLandingFailure() {
  const [failure, setFailure] = useState<Error | null>(null);
  if (failure) throw failure;
  return setFailure;
}

export function useLeaveWhenAccessLost(rotaError: unknown, rotaRef: RotaRef) {
  const { venueId } = rotaRef;
  const queryClient = useQueryClient();
  const router = useRouter();
  const accessLost = useAccessLost(rotaError, rotaRef);
  const failWith = useLandingFailure();

  useEffect(() => {
    if (!accessLost) return;
    let gone = false;
    landingAfterAccessLost(queryClient, venueId)
      .then((landing) => (gone ? undefined : router.navigate(landing)))
      .catch((error: unknown) => {
        if (!gone) failWith(error instanceof Error ? error : new Error(String(error)));
      });
    return () => {
      gone = true;
    };
  }, [accessLost, queryClient, router, venueId, failWith]);

  return accessLost;
}
