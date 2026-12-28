import { useSyncExternalStore } from 'react';

interface InstallPromptEvent extends Event {
  prompt(): Promise<unknown>;
}

declare global {
  interface WindowEventMap {
    beforeinstallprompt: InstallPromptEvent;
  }
}

let waitingPrompt: InstallPromptEvent | null = null;
const listeners = new Set<() => void>();

function keep(prompt: InstallPromptEvent | null) {
  waitingPrompt = prompt;
  listeners.forEach((listener) => listener());
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function listenForInstallPrompt() {
  addEventListener('beforeinstallprompt', (event) => {
    event.preventDefault();
    keep(event);
  });
  addEventListener('appinstalled', () => keep(null));
}

export function useInstallPrompt() {
  const prompt = useSyncExternalStore(subscribe, () => waitingPrompt);
  if (!prompt) {
    return null;
  }
  return async function showInstallPrompt() {
    keep(null);
    await prompt.prompt();
  };
}
