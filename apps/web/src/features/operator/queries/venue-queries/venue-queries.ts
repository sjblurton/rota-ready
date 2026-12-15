import { operatorVenueListSchema } from '@rota-ready/shared';
import { queryOptions } from '@tanstack/react-query';
import { apiGet } from '@/lib/api/api';

export const operatorVenuesQuery = queryOptions({
  queryKey: ['operator', 'venues'],
  queryFn: () => apiGet('/api/operator/venues', operatorVenueListSchema),
  staleTime: 'static',
});
