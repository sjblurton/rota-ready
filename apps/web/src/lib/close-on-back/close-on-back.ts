import { useBlocker } from '@tanstack/react-router';

export function useCloseOnBack({ open }: { open: boolean }) {
  useBlocker({
    shouldBlockFn: ({ action }) => {
      if (action !== 'BACK') {
        return false;
      }
      document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true }));
      return true;
    },
    enableBeforeUnload: false,
    disabled: !open,
  });
}
