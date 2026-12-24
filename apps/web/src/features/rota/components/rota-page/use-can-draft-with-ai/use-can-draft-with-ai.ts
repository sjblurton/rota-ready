import { useSuspenseQuery } from '@tanstack/react-query';
import { canDraftWithAi } from '@/features/rota/components/rota-page/can-draft-with-ai/can-draft-with-ai';
import { rotaQuery, type RotaRef } from '@/features/rota/queries/rota-queries/rota-queries';
import { venueQuery } from '@/features/venues/queries/venue-queries/venue-queries';

interface UseCanDraftWithAiArguments {
  rotaRef: RotaRef;
  weekStarted: boolean;
}

export function useCanDraftWithAi({ rotaRef, weekStarted }: UseCanDraftWithAiArguments) {
  const { data: venue } = useSuspenseQuery(venueQuery(rotaRef.venueId));
  const { data: rota } = useSuspenseQuery(rotaQuery(rotaRef));
  return canDraftWithAi({ weekStarted, planAllowsDraft: venue.canDraftRota, status: rota.status });
}
