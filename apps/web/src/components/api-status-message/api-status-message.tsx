import { LoaderCircleIcon, WifiOffIcon } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Alert, AlertAction, AlertDescription } from '@/shadcn/components/ui/alert';
import { Button } from '@/shadcn/components/ui/button';
import { apiOutage, checkApiNow, useApiStatus } from '@/lib/api-status/api-status';

const outageMessageKey = {
  [apiOutage.unreachable]: 'apiStatus.unreachable',
  [apiOutage.dbDown]: 'apiStatus.dbDown',
  [apiOutage.offline]: 'apiStatus.offline',
} as const;

export function ApiStatusMessage() {
  const { t } = useTranslation();
  const { outage, slow, loadingPageShown } = useApiStatus();

  if (outage) {
    return (
      <Alert variant="destructive" className="pointer-events-auto shadow-lg sm:max-w-md">
        <WifiOffIcon aria-hidden />
        <AlertDescription className="max-sm:pr-28">{t(outageMessageKey[outage])}</AlertDescription>
        {outage !== apiOutage.offline && (
          <AlertAction>
            <Button variant="outline" size="sm" onClick={() => void checkApiNow()}>
              {t('apiStatus.tryAgainNow')}
            </Button>
          </AlertAction>
        )}
      </Alert>
    );
  }
  if (!slow || loadingPageShown) {
    return null;
  }
  return (
    <Alert role="status" className="pointer-events-auto shadow-lg sm:max-w-md">
      <LoaderCircleIcon aria-hidden className="animate-spin" />
      <AlertDescription>{t('apiStatus.slow')}</AlertDescription>
    </Alert>
  );
}
