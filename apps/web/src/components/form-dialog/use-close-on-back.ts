import { useBlocker, useRouter } from '@tanstack/react-router';
import { useEffect } from 'react';

export function useCloseOnBack({ open }: { open: boolean }) {
  const router = useRouter();
  useBlocker({
    shouldBlockFn: ({ action }) => {
      if (action !== 'BACK') return false;
      document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
      return true;
    },
    enableBeforeUnload: false,
    disabled: !open,
  });

  useEffect(() => {
    if (!open || router.history.canGoBack()) return undefined;
    router.history.push(router.history.location.href);
    return () => router.history.back({ ignoreBlocker: true });
  }, [open, router]);
}
