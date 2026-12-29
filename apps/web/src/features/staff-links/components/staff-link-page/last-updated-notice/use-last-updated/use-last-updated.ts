import { formatDate, formatTime, localDateOf } from '@rota-ready/shared';
import { useSuspenseQuery } from '@tanstack/react-query';
import { useSyncExternalStore } from 'react';
import { useTranslation } from 'react-i18next';
import { staffLinkPageQuery } from '@/features/staff-links/queries/staff-link-queries/staff-link-queries';
import { useHasNoInternet } from '@/features/staff-links/hooks/use-has-no-internet/use-has-no-internet';
import { useIsOnline } from '@/features/staff-links/hooks/use-is-online/use-is-online';

const USUAL_REFRESH_MS = 3000;

const messageKeys = {
  noInternet: { today: 'staffLink.page.noInternetToday', earlier: 'staffLink.page.noInternetEarlier' },
  unconfirmed: { today: 'staffLink.page.lastUpdatedToday', earlier: 'staffLink.page.lastUpdatedEarlier' },
} as const;

let doubtedAt = performance.timeOrigin;

function doubt() {
  doubtedAt = Date.now();
}

addEventListener('offline', doubt);
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'visible') {
    doubt();
  }
});

function subscribeToClock(listener: () => void) {
  const timer = setInterval(listener, 1000);
  document.addEventListener('visibilitychange', listener);
  return () => {
    clearInterval(timer);
    document.removeEventListener('visibilitychange', listener);
  };
}

export function useLastUpdated(token: string) {
  const { t } = useTranslation();
  const {
    data: { timeZone },
    dataUpdatedAt,
    refetch,
  } = useSuspenseQuery(staffLinkPageQuery(token));
  const now = useSyncExternalStore(subscribeToClock, () => Math.floor(Date.now() / 1000) * 1000);
  const shiftsDoubtedAt = useSyncExternalStore(subscribeToClock, () => doubtedAt);
  const isOnline = useIsOnline();
  const isLate = dataUpdatedAt < shiftsDoubtedAt && now - shiftsDoubtedAt >= USUAL_REFRESH_MS;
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
