import { useBlocker } from '@tanstack/react-router';

type UseCloseOnBackArgs = { open: boolean; onClose: () => void };

export function useCloseOnBack({ open, onClose }: UseCloseOnBackArgs) {
  useBlocker({
    shouldBlockFn: ({ action }) => {
      if (action !== 'BACK') return false;
      onClose();
      return true;
    },
    enableBeforeUnload: false,
    disabled: !open,
  });
}
