import { currentUserSchema } from '@rota-ready/shared';
import { queryOptions } from '@tanstack/react-query';
import { apiPut } from '@/lib/api/api';

export const bootstrapCurrentUserQuery = queryOptions({
  queryKey: ['currentUser'],
  queryFn: () => apiPut('/api/me', undefined, currentUserSchema),
  staleTime: 'static',
});
