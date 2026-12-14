import { operatorSchema } from '@rota-ready/shared';
import { queryOptions } from '@tanstack/react-query';
import { apiGet } from '@/lib/api/api';

export const operatorQuery = queryOptions({
  queryKey: ['operator'],
  queryFn: () => apiGet('/api/operator', operatorSchema),
  staleTime: 'static',
});
