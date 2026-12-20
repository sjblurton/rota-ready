import { useSyncExternalStore } from 'react';

const PHONE_QUERY = '(max-width: 1023.98px)';
const BELOW_DIALOG_HEADER = { top: '5rem' };

function subscribeToPhoneWidth(onChange: () => void) {
  const query = matchMedia(PHONE_QUERY);
  query.addEventListener('change', onChange);
  return () => query.removeEventListener('change', onChange);
}

function isPhoneWidth() {
  return matchMedia(PHONE_QUERY).matches;
}

export function useToasterPosition() {
  const isOnPhone = useSyncExternalStore(subscribeToPhoneWidth, isPhoneWidth, () => false);
  if (!isOnPhone) {
    return { position: 'bottom-right' } as const;
  }
  return { position: 'top-center', offset: BELOW_DIALOG_HEADER, mobileOffset: BELOW_DIALOG_HEADER } as const;
}
