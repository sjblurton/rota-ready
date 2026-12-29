import { useSyncExternalStore } from 'react';

let viewedAt = performance.timeOrigin;

document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'visible') {
    viewedAt = Date.now();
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
  const broughtIntoViewAt = useSyncExternalStore(subscribe, () => viewedAt);
  return { now, broughtIntoViewAt };
}
