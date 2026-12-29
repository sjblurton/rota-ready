import { formatDate, formatTime, localDateOf } from '@rota-ready/shared';
import { useSuspenseQuery } from '@tanstack/react-query';
import type { TFunction } from 'i18next';
import { useSyncExternalStore } from 'react';
import { useTranslation } from 'react-i18next';
import { staffLinkPageQuery } from '@/features/staff-links/queries/staff-link-queries/staff-link-queries';
import { useHasNoInternet } from '@/features/staff-links/hooks/use-has-no-internet/use-has-no-internet';
import { useIsOnline } from '@/features/staff-links/hooks/use-is-online/use-is-online';
import { isLateToConfirm, shiftsDoubtedAt } from '@/features/staff-links/utils/shifts-doubt/shifts-doubt';

const CLOCK_TICK_MS = 250;

const messageKeys = {
  noInternet: { today: 'staffLink.page.noInternetToday', earlier: 'staffLink.page.noInternetEarlier' },
  unconfirmed: { today: 'staffLink.page.lastUpdatedToday', earlier: 'staffLink.page.lastUpdatedEarlier' },
} as const;

function subscribeToClock(listener: () => void) {
  const timer = setInterval(listener, CLOCK_TICK_MS);
  document.addEventListener('visibilitychange', listener);
  return () => {
    clearInterval(timer);
    document.removeEventListener('visibilitychange', listener);
  };
}

type LastUpdatedMessageArguments = {
  t: TFunction;
  confirmedAt: number;
  today: string;
  timeZone: string;
  hasNoInternet: boolean;
};

function lastUpdatedMessage({ t, confirmedAt, today, timeZone, hasNoInternet }: LastUpdatedMessageArguments) {
  const updatedAt = new Date(confirmedAt);
  const isToday = localDateOf(updatedAt, timeZone) === today;
  const keys = messageKeys[hasNoInternet ? 'noInternet' : 'unconfirmed'];
  return t(keys[isToday ? 'today' : 'earlier'], {
    time: formatTime(updatedAt, { timeZone }),
    date: formatDate(updatedAt, { timeZone }),
  });
}

export function useLastUpdated(token: string) {
  const { t } = useTranslation();
  const {
    data: { timeZone },
    dataUpdatedAt,
    refetch,
  } = useSuspenseQuery(staffLinkPageQuery(token));
  const today = useSyncExternalStore(subscribeToClock, () => localDateOf(new Date(), timeZone));
  const isLate = useSyncExternalStore(subscribeToClock, () =>
    isLateToConfirm({ confirmedAt: dataUpdatedAt, doubtedAt: shiftsDoubtedAt(), now: Date.now() }),
  );
  const isOnline = useIsOnline();
  const isUnconfirmed = !isOnline || isLate;
  const hasNoInternet = useHasNoInternet({ isInDoubt: isUnconfirmed, onBack: () => void refetch() });

  if (!isUnconfirmed) {
    return null;
  }
  const message = lastUpdatedMessage({ t, confirmedAt: dataUpdatedAt, today, timeZone, hasNoInternet });
  return { message, isOnline, hasNoInternet, tryAgain: refetch };
}
