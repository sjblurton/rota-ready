import { useState } from 'react';
import { focusCoverRequests } from '../../focus-cover-requests/focus-cover-requests';
import { useRotaFocusTargets } from '../../use-rota-focus-targets/use-rota-focus-targets';

export function useKeptFocus() {
  const focusTargets = useRotaFocusTargets();
  const [keepFocus] = useState(() => (element: HTMLElement | null) => () => {
    if (!element?.contains(document.activeElement)) {
      return;
    }
    const { shiftId } = element.dataset;
    queueMicrotask(() => focusCoverRequests(focusTargets, shiftId));
  });
  return keepFocus;
}
