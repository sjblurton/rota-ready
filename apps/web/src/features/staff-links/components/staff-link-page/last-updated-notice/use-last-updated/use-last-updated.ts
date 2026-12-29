import { formatDate, formatTime, localDateOf } from '@rota-ready/shared';
import { useSuspenseQuery } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { staffLinkPageQuery } from '@/features/staff-links/queries/staff-link-queries/staff-link-queries';
import { useHasNoInternet } from '@/lib/use-has-no-internet/use-has-no-internet';
import { useIsOnline } from '@/lib/use-is-online/use-is-online';
import { usePageClock } from './use-page-clock/use-page-clock';

const USUAL_REFRESH_MS = 3000;

const messageKeys = {
  noInternet: { today: 'staffLink.page.noInternetToday', earlier: 'staffLink.page.noInternetEarlier' },
  unconfirmed: { today: 'staffLink.page.lastUpdatedToday', earlier: 'staffLink.page.lastUpdatedEarlier' },
} as const;

export function useLastUpdated(token: string) {
  const { t } = useTranslation();
  const {
    data: { timeZone },
    dataUpdatedAt,
    refetch,
  } = useSuspenseQuery(staffLinkPageQuery(token));
  const { now, doubtedAt } = usePageClock();
  const isOnline = useIsOnline();
  const isLate = dataUpdatedAt < doubtedAt && now - doubtedAt >= USUAL_REFRESH_MS;
  const isUnconfirmed = !isOnline || isLate;
  const hasNoInternet = useHasNoInternet({ isInDoubt: isUnconfirmed, onBack: () => void refetch() });

  if (!isUnconfirmed) {
    return null;
  }
  const updatedAt = new Date(dataUpdatedAt);
  const isToday = localDateOf(updatedAt, timeZone) === localDateOf(new Date(now), timeZone);
  const keys = messageKeys[hasNoInternet ? 'noInternet' : 'unconfirmed'];
  const message = t(keys[isToday ? 'today' : 'earlier'], {
    time: formatTime(updatedAt, { timeZone }),
    date: formatDate(updatedAt, { timeZone }),
  });
  return { message, isOnline, hasNoInternet, tryAgain: refetch };
}
