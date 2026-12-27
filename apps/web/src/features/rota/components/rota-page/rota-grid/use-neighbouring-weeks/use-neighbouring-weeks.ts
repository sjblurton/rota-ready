import { addDays } from '@rota-ready/shared';
import { useQuery } from '@tanstack/react-query';
import { rotaQuery, type RotaRef } from '@/features/rota/queries/rota-queries/rota-queries';
import { retryUnlessNotFound } from '@/lib/api/api';

export function useNeighbouringWeeks(rotaRef: RotaRef) {
  const { data: lastWeek } = useQuery({
    ...rotaQuery({ ...rotaRef, weekStart: addDays(rotaRef.weekStart, -7) }),
    retry: retryUnlessNotFound,
  });
  const { data: nextWeek } = useQuery({
    ...rotaQuery({ ...rotaRef, weekStart: addDays(rotaRef.weekStart, 7) }),
    retry: retryUnlessNotFound,
  });
  return { lastWeek, nextWeek };
}
