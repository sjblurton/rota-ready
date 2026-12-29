import { useSyncExternalStore } from 'react';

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

function subscribe(listener: () => void) {
  const timer = setInterval(listener, 1000);
  document.addEventListener('visibilitychange', listener);
  return () => {
    clearInterval(timer);
    document.removeEventListener('visibilitychange', listener);
  };
}

export function usePageClock() {
  const now = useSyncExternalStore(subscribe, () => Math.floor(Date.now() / 1000) * 1000);
  const shiftsDoubtedAt = useSyncExternalStore(subscribe, () => doubtedAt);
  return { now, doubtedAt: shiftsDoubtedAt };
}
