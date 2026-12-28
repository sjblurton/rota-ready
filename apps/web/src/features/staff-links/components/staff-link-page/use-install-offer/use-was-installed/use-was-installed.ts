import { useSyncExternalStore } from 'react';

const installedSinceLoad = new Set<string>();

function installedKey(staffMemberId: string) {
  return `rota-ready:staff-app-installed:${staffMemberId}`;
}

function wasInstalled(staffMemberId: string) {
  if (installedSinceLoad.has(staffMemberId)) {
    return true;
  }
  try {
    return localStorage.getItem(installedKey(staffMemberId)) !== null;
  } catch {
    return false;
  }
}

function rememberInstall(staffMemberId: string) {
  installedSinceLoad.add(staffMemberId);
  try {
    localStorage.setItem(installedKey(staffMemberId), 'yes');
  } catch {
    return;
  }
}

export function useWasInstalled(staffMemberId: string) {
  function subscribe(onChange: () => void) {
    function installed() {
      rememberInstall(staffMemberId);
      onChange();
    }
    addEventListener('appinstalled', installed);
    return () => removeEventListener('appinstalled', installed);
  }

  return useSyncExternalStore(subscribe, () => wasInstalled(staffMemberId));
}
