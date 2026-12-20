import { useSyncExternalStore } from 'react';

const PHONE_QUERY = '(max-width: 639.98px)';
const BELOW_DIALOG_HEADER = { top: '5rem' };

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
  if (!onPhone) return { position: 'bottom-right' } as const;
  return { position: 'top-center', offset: BELOW_DIALOG_HEADER, mobileOffset: BELOW_DIALOG_HEADER } as const;
}
