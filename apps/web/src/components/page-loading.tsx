import { LoaderCircleIcon } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { useSlowLoadingPage } from '@/components/page-loading/use-slow-loading-page';

export function PageLoading() {
  const { t } = useTranslation();
  const slow = useSlowLoadingPage();

  return (
    <div
      role="status"
      className="mx-auto flex min-h-[60svh] max-w-xl flex-col items-center justify-center gap-3 p-10 text-center"
    >
      <LoaderCircleIcon aria-hidden className="size-6 animate-spin text-muted-foreground" />
      <p className="font-medium">{t('loading.title')}</p>
      {slow && <p className="text-sm text-muted-foreground">{t('apiStatus.slow')}</p>}
    </div>
  );
}
