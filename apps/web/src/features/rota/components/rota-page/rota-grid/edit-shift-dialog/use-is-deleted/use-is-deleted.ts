import { useSuspenseQuery } from '@tanstack/react-query';
import { rotaQuery, type RotaRef } from '@/features/rota/queries/rota-queries/rota-queries';

export function useIsDeleted(rotaRef: RotaRef, shiftId: string) {
  const { data: rota } = useSuspenseQuery(rotaQuery(rotaRef));
  return rota.shifts.every(({ id }) => id !== shiftId);
}
