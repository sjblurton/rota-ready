import { useQuery } from '@tanstack/react-query';
import type { DraftState } from '@/features/rota/components/rota-page/use-draft-with-ai/use-draft-with-ai';
import { draftShortfallsQuery, type RotaRef } from '@/features/rota/queries/rota-queries/rota-queries';

export function useDraftShortfalls(rotaRef: RotaRef, state: DraftState) {
  const canRead = 'canReadShortfalls' in state && state.canReadShortfalls;
  const { data, errorUpdateCount } = useQuery({ ...draftShortfallsQuery(rotaRef), enabled: canRead });
  if (!canRead) {
    return [];
  }
  return data === undefined && errorUpdateCount > 0 ? null : data;
}
