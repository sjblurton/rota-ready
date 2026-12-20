import { useBlocker, useRouter } from '@tanstack/react-router';

export function useCloseOnBack({ open }: { open: boolean }) {
  const router = useRouter();
  useBlocker({
    shouldBlockFn: ({ action }) => {
      if (action !== 'BACK') return false;
      router._scroll.n = false;
      document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
      return true;
    },
    enableBeforeUnload: false,
    disabled: !open,
  });
}
