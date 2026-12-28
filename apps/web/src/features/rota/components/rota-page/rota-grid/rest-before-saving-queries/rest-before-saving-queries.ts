import { restBeforeSavingSchema, type restBeforeSavingRequestSchema } from '@rota-ready/shared';
import { queryOptions } from '@tanstack/react-query';
import type { z } from 'zod';
import { allRestBeforeSavingKey, rotaPath, type RotaRef } from '@/features/rota/queries/rota-queries/rota-queries';
import { apiPost, retryUnlessNotFound } from '@/lib/api/api';

const JUST_FETCHED_MS = 2000;

export type RestBeforeSavingRequest = z.input<typeof restBeforeSavingRequestSchema>;

export function restBeforeSavingQuery(rotaRef: RotaRef, request: RestBeforeSavingRequest | null) {
  return queryOptions({
    queryKey: [...allRestBeforeSavingKey(rotaRef.venueId), rotaRef, request],
    queryFn: () => apiPost(`${rotaPath(rotaRef)}/rest-warnings`, request, restBeforeSavingSchema),
    enabled: request !== null,
    staleTime: JUST_FETCHED_MS,
    gcTime: 0,
    retry: retryUnlessNotFound,
  });
}
