import { LoaderCircleIcon, WifiOffIcon } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { useReloadOnRecovery } from './use-reload-on-recovery';
import { Alert, AlertAction, AlertDescription } from '@/shadcn/components/ui/alert';
import { Button } from '@/shadcn/components/ui/button';
import { apiOutage, checkApiNow, useApiStatus } from '@/lib/api-status/api-status';

const outageMessageKey = {
  [apiOutage.unreachable]: 'apiStatus.unreachable',
  [apiOutage.dbDown]: 'apiStatus.dbDown',
  [apiOutage.offline]: 'apiStatus.offline',
} as const;

export function ApiStatusAlert() {
  const { t } = useTranslation();
  const { outage, slow, loadingPageShown } = useApiStatus();
  useReloadOnRecovery();

  if (!outage && (!slow || loadingPageShown)) return null;

  return (
    <>
      <div aria-hidden className="h-24" />
      <div className="pointer-events-none fixed inset-x-0 bottom-0 z-50 mx-auto max-w-app px-6 pb-4 sm:px-10">
        {outage ? (
          <Alert variant="destructive" className="pointer-events-auto shadow-lg sm:max-w-md">
            <WifiOffIcon aria-hidden />
            <AlertDescription>{t(outageMessageKey[outage])}</AlertDescription>
            {outage !== apiOutage.offline && (
              <AlertAction>
                <Button variant="outline" size="sm" onClick={() => void checkApiNow()}>
                  {t('apiStatus.tryAgainNow')}
                </Button>
              </AlertAction>
            )}
          </Alert>
        ) : (
          <Alert role="status" className="pointer-events-auto shadow-lg sm:max-w-md">
            <LoaderCircleIcon aria-hidden className="animate-spin" />
            <AlertDescription>{t('apiStatus.slow')}</AlertDescription>
          </Alert>
        )}
      </div>
    </>
  );
}
