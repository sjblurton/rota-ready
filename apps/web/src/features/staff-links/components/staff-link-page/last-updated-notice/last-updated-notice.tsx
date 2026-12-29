import { formatDate, formatTime, localDateOf } from '@rota-ready/shared';
import { useSuspenseQuery } from '@tanstack/react-query';
import { ClockIcon, WifiOffIcon } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { FullSizeButton } from '@/components/full-size-button/full-size-button';
import { Alert, AlertDescription } from '@/shadcn/components/ui/alert';
import { useLastUpdated } from './use-last-updated';
import { staffLinkPageQuery } from '@/features/staff-links/queries/staff-link-queries/staff-link-queries';

const messageKeys = {
  noInternet: { today: 'staffLink.page.noInternetToday', earlier: 'staffLink.page.noInternetEarlier' },
  unconfirmed: { today: 'staffLink.page.lastUpdatedToday', earlier: 'staffLink.page.lastUpdatedEarlier' },
} as const;

type LastUpdatedNoticeProps = { token: string; onConfirmed: () => void };

export function LastUpdatedNotice({ token, onConfirmed }: LastUpdatedNoticeProps) {
  const { t } = useTranslation();
  const {
    data: { timeZone },
  } = useSuspenseQuery(staffLinkPageQuery(token));
  const lastUpdated = useLastUpdated(token);

  if (!lastUpdated) {
    return null;
  }

  const { updatedAt, today, isOnline, hasNoInternet, tryAgain } = lastUpdated;
  const isToday = localDateOf(updatedAt, timeZone) === localDateOf(today, timeZone);
  const keys = messageKeys[hasNoInternet ? 'noInternet' : 'unconfirmed'];
  const Icon = hasNoInternet ? WifiOffIcon : ClockIcon;

  return (
    <Alert role="status" data-page-api-status={isOnline ? undefined : true}>
      <Icon aria-hidden />
      <AlertDescription>
        {t(keys[isToday ? 'today' : 'earlier'], {
          time: formatTime(updatedAt, { timeZone }),
          date: formatDate(updatedAt, { timeZone }),
        })}
      </AlertDescription>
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
