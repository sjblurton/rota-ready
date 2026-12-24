import { useRef } from 'react';

export function useFocusAfterAnswer() {
  const isFocusDueRef = useRef(false);

  function focusWhatComesNext() {
    isFocusDueRef.current = true;
  }

  function takeFocus(node: HTMLElement | null) {
    if (!node || !isFocusDueRef.current) {
      return;
    }
    isFocusDueRef.current = false;
    node.focus();
  }

  function takeFocusOnCard(node: HTMLElement | null) {
    takeFocus(node?.closest<HTMLElement>('[role="listitem"]') ?? null);
  }

  return { focusWhatComesNext, takeFocus, takeFocusOnCard };
}
