import { useBlocker } from '@tanstack/react-router';

const closingDialog = '[role="dialog"][data-state="closed"], [role="alertdialog"][data-state="closed"]';

function closeTheTopDialog() {
  if (document.querySelector(closingDialog)) {
    requestAnimationFrame(closeTheTopDialog);
    return;
  }
  document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
}

export function useCloseOnBack({ open }: { open: boolean }) {
  useBlocker({
    shouldBlockFn: ({ action }) => {
      if (action !== 'BACK') {
        return false;
      }
      closeTheTopDialog();
      return true;
    },
    enableBeforeUnload: false,
    disabled: !open,
  });
}
