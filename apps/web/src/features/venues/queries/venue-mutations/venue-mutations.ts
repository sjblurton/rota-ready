import {
  venueSchema,
  type ChangeStaffAppRequest,
  type CreateVenueRequest,
  type RenameVenueRequest,
  type Venue,
} from '@rota-ready/shared';
import { useMutation, useQueryClient, type QueryClient } from '@tanstack/react-query';
import { useNavigate } from '@tanstack/react-router';
import { useTranslation } from 'react-i18next';
import { myVenuesQuery, venueQuery } from '@/features/venues/queries/venue-queries/venue-queries';
import { landingAfterCreatingVenue } from '@/features/venues/utils/venue-landing/venue-landing';
import { apiPatch, apiPost, apiPut } from '@/lib/api/api';
import { toastApiError } from '@/lib/api-error-toast/api-error-toast';

export function useCreateVenue() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (request: CreateVenueRequest) => apiPost('/api/venues', request, venueSchema),
    onSuccess: async (venue) => {
      queryClient.setQueryData(venueQuery(venue.id).queryKey, venue);
      queryClient.setQueryData(myVenuesQuery.queryKey, (venues = []) => [...venues, venue]);
      await navigate(landingAfterCreatingVenue(venue.id));
    },
    onError: (error) => {
      toastApiError(t, error);
    },
  });
}

function storeUpdatedVenue(queryClient: QueryClient, updated: Venue) {
  queryClient.setQueryData(venueQuery(updated.id).queryKey, updated);
  queryClient.setQueryData(myVenuesQuery.queryKey, (venues) =>
    venues?.map((existing) => (existing.id === updated.id ? updated : existing)),
  );
}

export function useRenameVenue(venueId: string, { onSuccess }: { onSuccess?: (() => void) | undefined } = {}) {
  const { t } = useTranslation();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (request: RenameVenueRequest) => apiPatch(`/api/venues/${venueId}`, request, venueSchema),
    onSuccess: (updated) => {
      storeUpdatedVenue(queryClient, updated);
      onSuccess?.();
    },
    onError: (error) => {
      toastApiError(t, error);
    },
  });
}

export function useChangeStaffApp(venueId: string, { onSuccess }: { onSuccess?: (() => void) | undefined } = {}) {
  const { t } = useTranslation();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (request: ChangeStaffAppRequest) => apiPut(`/api/venues/${venueId}/staff-app`, request, venueSchema),
    onSuccess: (updated) => {
      storeUpdatedVenue(queryClient, updated);
      onSuccess?.();
    },
    onError: (error) => {
      toastApiError(t, error);
    },
  });
}
