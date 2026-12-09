import { LoaderCircleIcon, WifiOffIcon } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { useReloadOnRecovery } from '@/components/api-status-alert/use-reload-on-recovery';
import { Alert, AlertAction, AlertDescription } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { apiOutage, checkApiNow, useApiStatus } from '@/lib/api-status';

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
    <div className="sticky top-0 z-50 mx-auto max-w-app px-6 pt-4 sm:px-10">
      {outage ? (
        <Alert variant="destructive">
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
        <Alert role="status">
          <LoaderCircleIcon aria-hidden className="animate-spin" />
          <AlertDescription>{t('apiStatus.slow')}</AlertDescription>
        </Alert>
      )}
    </div>
  );
}
