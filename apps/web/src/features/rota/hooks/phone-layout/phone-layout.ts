import { useSyncExternalStore } from 'react';

const COMPUTER_LAYOUT_MIN_WIDTH_PX = 1024;
const SETTLE_MS = 250;
const computerLayoutQuery = `(min-width: ${COMPUTER_LAYOUT_MIN_WIDTH_PX}px)`;

const listeners = new Set<() => void>();
let phone: boolean | undefined;
let settling: ReturnType<typeof setTimeout> | undefined;

function commitWhenNoDialogIsOpen(next: boolean) {
  if (document.querySelector('[role="dialog"], [role="alertdialog"]')) {
    settling = setTimeout(() => commitWhenNoDialogIsOpen(next), SETTLE_MS);
    return;
  }
  phone = next;
  listeners.forEach((listener) => listener());
}

function settleOn(next: boolean) {
  clearTimeout(settling);
  if (next === phone) return;
  settling = setTimeout(() => commitWhenNoDialogIsOpen(next), SETTLE_MS);
}

function startWatching() {
  const media = window.matchMedia(computerLayoutQuery);
  phone = !media.matches;
  media.addEventListener('change', (event) => settleOn(!event.matches));
}

function isPhoneLayout() {
  if (phone === undefined) startWatching();
  return phone ?? false;
}

function subscribe(onChange: () => void) {
  listeners.add(onChange);
  return () => listeners.delete(onChange);
}

export function usePhoneLayout() {
  return useSyncExternalStore(subscribe, isPhoneLayout);
}
