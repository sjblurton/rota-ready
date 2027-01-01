import { useState, type FocusEvent } from 'react';

export function useTooltipAfterFocusScroll() {
  const [open, setOpen] = useState(false);

  function reopenAfterFocusScroll({ currentTarget }: FocusEvent<HTMLElement>) {
    requestAnimationFrame(() => {
      if (currentTarget.matches(':focus-visible')) {
        setOpen(true);
      }
    });
  }

  return { tooltipProps: { open, onOpenChange: setOpen }, triggerProps: { onFocus: reopenAfterFocusScroll } };
}
