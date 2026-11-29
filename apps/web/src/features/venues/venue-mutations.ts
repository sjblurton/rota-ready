import {
  venueSchema,
  type CreateVenueRequest,
  type UpdateVenueRequest,
  type Venue,
} from '@rota-ready/shared';
import { useMutation, useQueryClient, type QueryClient } from '@tanstack/react-query';
import { useNavigate } from '@tanstack/react-router';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';
import { forgetRotas } from '@/features/rota/rota-queries';
import { myVenuesQuery, venueQuery } from '@/features/venues/venue-queries';
import { apiErrorMessage } from '@/i18n/api-error-message';
import { apiPatch, apiPost } from '@/lib/api';

export function useCreateVenue() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (request: CreateVenueRequest) => apiPost('/api/venues', request, venueSchema),
    onSuccess: async (venue) => {
      queryClient.setQueryData(venueQuery(venue.id).queryKey, venue);
      queryClient.setQueryData(myVenuesQuery.queryKey, (venues = []) => [...venues, venue]);
      await navigate({ to: '/venues/$venueId', params: { venueId: venue.id } });
    },
    onError: (error) => {
      toast.error(apiErrorMessage(t, error));
    },
  });
}

function storeUpdatedVenue(queryClient: QueryClient, updated: Venue) {
  queryClient.setQueryData(venueQuery(updated.id).queryKey, updated);
  queryClient.setQueryData(myVenuesQuery.queryKey, (venues) =>
    venues?.map((existing) => (existing.id === updated.id ? updated : existing)),
  );
}

export function useUpdateVenue(venueId: string) {
  const { t } = useTranslation();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (request: UpdateVenueRequest) => apiPatch(`/api/venues/${venueId}`, request, venueSchema),
    onSuccess: (updated, request) => {
      storeUpdatedVenue(queryClient, updated);
      if (request.closeDownMinutes !== undefined) forgetRotas(queryClient, venueId);
    },
    onError: (error) => {
      toast.error(apiErrorMessage(t, error));
    },
  });
}
