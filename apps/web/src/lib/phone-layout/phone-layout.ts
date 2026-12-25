import { useSyncExternalStore } from 'react';

const COMPUTER_LAYOUT_MIN_WIDTH_PX = 1024;
const SETTLE_MS = 250;
const computerLayoutQuery = `(min-width: ${COMPUTER_LAYOUT_MIN_WIDTH_PX}px)`;

const holdsLayoutSelector = '[role="dialog"], [role="alertdialog"], [data-holds-layout]';

const listeners = new Set<() => void>();
let phone: boolean | undefined;
let settling: ReturnType<typeof setTimeout> | undefined;

function reportShownLayout() {
  document.documentElement.dataset.layout = phone ? 'phone' : 'computer';
}

function commitWhenNothingHoldsLayout(isNextPhone: boolean) {
  if (document.querySelector(holdsLayoutSelector)) {
    document.documentElement.dataset.layoutHeld = 'true';
    settling = setTimeout(() => commitWhenNothingHoldsLayout(isNextPhone), SETTLE_MS);
    return;
  }
  delete document.documentElement.dataset.layoutHeld;
  phone = isNextPhone;
  reportShownLayout();
  listeners.forEach((listener) => listener());
}

function settleOn(isNextPhone: boolean) {
  clearTimeout(settling);
  delete document.documentElement.dataset.layoutHeld;
  if (isNextPhone === phone) {
    return;
  }
  settling = setTimeout(() => commitWhenNothingHoldsLayout(isNextPhone), SETTLE_MS);
}

function startWatching() {
  const media = matchMedia(computerLayoutQuery);
  phone = !media.matches;
  reportShownLayout();
  media.addEventListener('change', (event) => settleOn(!event.matches));
}

function isPhoneLayout() {
  if (phone === undefined) {
    startWatching();
  }
  return phone ?? false;
}

function subscribe(onChange: () => void) {
  listeners.add(onChange);
  return () => listeners.delete(onChange);
}

function isPhoneLayoutWithoutWindow() {
  return false;
}

export function usePhoneLayout() {
  return useSyncExternalStore(subscribe, isPhoneLayout, isPhoneLayoutWithoutWindow);
}
