import { useSyncExternalStore } from 'react';

const PHONE_QUERY = '(max-width: 639.98px)';

function subscribeToPhoneWidth(onChange: () => void) {
  const query = window.matchMedia(PHONE_QUERY);
  query.addEventListener('change', onChange);
  return () => query.removeEventListener('change', onChange);
}

function isPhoneWidth() {
  return window.matchMedia(PHONE_QUERY).matches;
}

export function useToasterPosition() {
  const onPhone = useSyncExternalStore(subscribeToPhoneWidth, isPhoneWidth, () => false);
  return onPhone ? 'top-center' : 'bottom-right';
}
