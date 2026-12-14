import { errorGroupListSchema } from '@rota-ready/shared';
import { queryOptions } from '@tanstack/react-query';
import { apiGet } from '@/lib/api/api';

export const errorGroupsQuery = queryOptions({
  queryKey: ['operator', 'errors'],
  queryFn: () => apiGet('/api/operator/errors', errorGroupListSchema),
  staleTime: 'static',
});
