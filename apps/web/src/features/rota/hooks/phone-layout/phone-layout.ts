import { useSyncExternalStore } from 'react';

const COMPUTER_LAYOUT_MIN_WIDTH_PX = 1024;
const computerLayoutQuery = `(min-width: ${COMPUTER_LAYOUT_MIN_WIDTH_PX}px)`;

function subscribe(onChange: () => void) {
  const media = window.matchMedia(computerLayoutQuery);
  media.addEventListener('change', onChange);
  return () => media.removeEventListener('change', onChange);
}

function isPhoneLayout() {
  return !window.matchMedia(computerLayoutQuery).matches;
}

export function usePhoneLayout() {
  return useSyncExternalStore(subscribe, isPhoneLayout);
}
