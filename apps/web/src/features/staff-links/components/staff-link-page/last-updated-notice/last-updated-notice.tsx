import { ClockIcon, WifiOffIcon } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { FullSizeButton } from '@/components/full-size-button/full-size-button';
import { Alert, AlertDescription } from '@/shadcn/components/ui/alert';
import { useLastUpdated } from './use-last-updated/use-last-updated';

type LastUpdatedNoticeProps = { token: string; onConfirmed: () => void };

export function LastUpdatedNotice({ token, onConfirmed }: LastUpdatedNoticeProps) {
  const { t } = useTranslation();
  const lastUpdated = useLastUpdated(token);

  if (!lastUpdated) {
    return null;
  }

  const { message, isOnline, hasNoInternet, tryAgain } = lastUpdated;
  const Icon = hasNoInternet ? WifiOffIcon : ClockIcon;

  return (
    <Alert role="status" data-page-api-status={isOnline ? undefined : true}>
      <Icon aria-hidden />
      <AlertDescription>{message}</AlertDescription>
      {isOnline && (
        <FullSizeButton
          variant="outline"
          className="col-start-2 mt-2 justify-self-start"
          onClick={() =>
            void tryAgain().then(({ isSuccess }) => {
              if (isSuccess) {
                onConfirmed();
              }
            })
          }
        >
          {t('pageLoadError.tryAgain')}
        </FullSizeButton>
      )}
    </Alert>
  );
}
