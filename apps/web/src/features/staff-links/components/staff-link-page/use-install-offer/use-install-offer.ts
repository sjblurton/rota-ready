import { useState } from 'react';
import { useInstallPrompt } from '@/lib/install-prompt/install-prompt';
import { isAndroid } from '../is-android/is-android';
import { isIphone } from '../is-iphone/is-iphone';
import { useWasInstalled } from './use-was-installed/use-was-installed';

export const installOffer = { card: 'card', link: 'link', none: 'none' } as const;

function dismissedKey(staffMemberId: string) {
  return `rota-ready:staff-app-not-now:${staffMemberId}`;
}

function wasDismissed(staffMemberId: string) {
  try {
    return localStorage.getItem(dismissedKey(staffMemberId)) !== null;
  } catch {
    return false;
  }
}

function rememberDismissal(staffMemberId: string) {
  try {
    localStorage.setItem(dismissedKey(staffMemberId), 'yes');
  } catch {
    return;
  }
}

function isRunningAsApp() {
  const { standalone } = navigator as Navigator & { standalone?: boolean };
  return standalone === true || matchMedia('(display-mode: standalone)').matches;
}

export function useInstallOffer(staffMemberId: string) {
  const showInstallPrompt = useInstallPrompt();
  const wasInstalled = useWasInstalled(staffMemberId);
  const [isDismissed, setIsDismissed] = useState(() => wasDismissed(staffMemberId));

  function dismiss() {
    rememberDismissal(staffMemberId);
    setIsDismissed(true);
  }

  function offer() {
    const hasGuide = isIphone() || (isAndroid() && !wasInstalled);
    if (isRunningAsApp() || (showInstallPrompt === null && !hasGuide)) {
      return installOffer.none;
    }
    return isDismissed ? installOffer.link : installOffer.card;
  }

  return { offer: offer(), dismiss };
}
