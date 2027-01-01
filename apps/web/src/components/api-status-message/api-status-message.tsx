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

const layouts = {
  banner: {
    alert: 'pointer-events-auto shadow-lg sm:max-w-md',
    text: 'max-sm:pr-28',
    action: '',
  },
  stacked: {
    alert: 'has-data-[slot=alert-action]:pr-2.5',
    text: '',
    action: 'static col-start-2 mt-2 justify-self-start',
  },
} as const;

interface ApiStatusMessageProps {
  layout?: keyof typeof layouts | 'line';
}

export function ApiStatusMessage({ layout = 'banner' }: ApiStatusMessageProps) {
  const { t } = useTranslation();
  const { outage, slow, loadingPageShown } = useApiStatus();

  if (layout === 'line') {
    return outage ? <p className="text-sm text-destructive">{t(outageMessageKey[outage])}</p> : null;
  }
  const looks = layouts[layout];
  if (outage) {
    return (
      <Alert variant="destructive" className={looks.alert}>
        <WifiOffIcon aria-hidden />
        <AlertDescription className={looks.text}>{t(outageMessageKey[outage])}</AlertDescription>
        {outage !== apiOutage.offline && (
          <AlertAction className={looks.action}>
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
    <Alert role="status" className={looks.alert}>
      <LoaderCircleIcon aria-hidden className="animate-spin" />
      <AlertDescription>{t('apiStatus.slow')}</AlertDescription>
    </Alert>
  );
}
