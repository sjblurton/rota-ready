import { restBeforeSavingSchema, type restBeforeSavingRequestSchema } from '@rota-ready/shared';
import { queryOptions, skipToken } from '@tanstack/react-query';
import type { z } from 'zod';
import { allRotasKey, rotaPath, type RotaRef } from '@/features/rota/queries/rota-queries/rota-queries';
import { apiPost, retryUnlessNotFound } from '@/lib/api/api';

const JUST_FETCHED_MS = 2000;

export type RestBeforeSavingRequest = z.input<typeof restBeforeSavingRequestSchema>;

export function restBeforeSavingQuery(rotaRef: RotaRef, request: RestBeforeSavingRequest | null) {
  return queryOptions({
    queryKey: [...allRotasKey(rotaRef.venueId), 'rest-before-saving', rotaRef, request],
    queryFn: request ? () => apiPost(`${rotaPath(rotaRef)}/rest-warnings`, request, restBeforeSavingSchema) : skipToken,
    staleTime: JUST_FETCHED_MS,
    retry: retryUnlessNotFound,
  });
}
