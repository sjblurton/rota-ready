import { useQueryClient, type QueryClient } from '@tanstack/react-query';
import { useRouter } from '@tanstack/react-router';
import { useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';
import { onApiRecovered, watchBrowserConnection } from '@/lib/api-status/api-status';

function reloadEveryQuery(queryClient: QueryClient) {
  queryClient.removeQueries({ type: 'inactive' });
  queryClient
    .getQueryCache()
    .findAll({ type: 'active' })
    .forEach((query) => {
      void query.fetch().catch(() => undefined);
    });
}

export function useReloadOnRecovery() {
  const { t } = useTranslation();
  const queryClient = useQueryClient();
  const router = useRouter();

  useEffect(() => watchBrowserConnection(), []);

  useEffect(
    () =>
      onApiRecovered(() => {
        reloadEveryQuery(queryClient);
        void router.invalidate();
        toast.success(t('apiStatus.backOnline'));
      }),
    [queryClient, router, t],
  );
}
