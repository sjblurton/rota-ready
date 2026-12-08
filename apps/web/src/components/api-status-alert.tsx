import { LoaderCircleIcon, WifiOffIcon } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { useReloadOnRecovery } from '@/components/api-status-alert/use-reload-on-recovery';
import { Alert, AlertAction, AlertDescription } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { apiOutage, checkApiNow, useApiStatus } from '@/lib/api-status';

export function ApiStatusAlert() {
  const { t } = useTranslation();
  const { outage, startingUp } = useApiStatus();
  useReloadOnRecovery();

  if (!outage && !startingUp) return null;

  return (
    <div className="sticky top-0 z-50 mx-auto max-w-app px-6 pt-4 sm:px-10">
      {outage ? (
        <Alert variant="destructive">
          <WifiOffIcon aria-hidden />
          <AlertDescription>
            {outage === apiOutage.dbDown ? t('apiStatus.dbDown') : t('apiStatus.unreachable')}
          </AlertDescription>
          <AlertAction>
            <Button variant="outline" size="sm" onClick={() => void checkApiNow()}>
              {t('apiStatus.tryAgainNow')}
            </Button>
          </AlertAction>
        </Alert>
      ) : (
        <Alert role="status">
          <LoaderCircleIcon aria-hidden className="animate-spin" />
          <AlertDescription>{t('apiStatus.startingUp')}</AlertDescription>
        </Alert>
      )}
    </div>
  );
}
