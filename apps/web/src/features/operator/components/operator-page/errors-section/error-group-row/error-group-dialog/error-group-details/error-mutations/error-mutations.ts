import { errorGroupListSchema, errorGroupSchema, type ErrorGroup } from '@rota-ready/shared';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { errorGroupQuery } from '@/features/operator/queries/error-queries/error-queries';
import { apiPost } from '@/lib/api/api';
import { toastApiError } from '@/lib/api-error-toast/api-error-toast';

function isErrorGroupList(queryKey: readonly unknown[]) {
  return queryKey[0] === 'operator' && queryKey.at(-1) === 'errors';
}

function withMute(groups: unknown, changed: ErrorGroup) {
  const list = errorGroupListSchema.safeParse(groups);
  return list.success
    ? list.data.map((group) => (group.id === changed.id ? { ...group, mutedAt: changed.mutedAt } : group))
    : groups;
}

export function useSetErrorMuted(groupId: string) {
  const { t } = useTranslation();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (shouldMute: boolean) =>
      apiPost(`/api/operator/errors/${groupId}/${shouldMute ? 'mute' : 'unmute'}`, {}, errorGroupSchema),
    onSuccess: (group) => {
      queryClient.setQueryData(errorGroupQuery(groupId).queryKey, (detail) =>
        detail ? { ...detail, mutedAt: group.mutedAt } : detail,
      );
      queryClient.setQueriesData({ predicate: ({ queryKey }) => isErrorGroupList(queryKey) }, (groups) =>
        withMute(groups, group),
      );
    },
    onError: (error) => toastApiError(t, error),
  });
}
