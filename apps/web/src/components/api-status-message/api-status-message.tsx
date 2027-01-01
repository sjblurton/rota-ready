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

const layoutName = { banner: 'banner', stacked: 'stacked', line: 'line' } as const;

const layouts = {
  [layoutName.banner]: {
    alert: 'pointer-events-auto shadow-lg sm:max-w-md',
    text: 'max-sm:pr-28',
    action: '',
  },
  [layoutName.stacked]: {
    alert: 'has-data-[slot=alert-action]:pr-2.5',
    text: '',
    action: 'static col-start-2 mt-2 justify-self-start',
  },
} as const;

interface ApiStatusMessageProps {
  layout?: (typeof layoutName)[keyof typeof layoutName];
}

export function ApiStatusMessage({ layout = layoutName.banner }: ApiStatusMessageProps) {
  const { t } = useTranslation();
  const { outage, slow, loadingPageShown } = useApiStatus();

  if (outage && layout === layoutName.line) {
    return <p className="text-sm text-destructive">{t(outageMessageKey[outage])}</p>;
  }
  if (layout === layoutName.line) {
    return null;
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
