import { useEffect } from 'react';

export function useArrowKeys(step: (by: 1 | -1) => void) {
  useEffect(() => {
    function onKeyDown(event: KeyboardEvent) {
      const target = event.target;
      const isTyping =
        target instanceof Element && Boolean(target.closest('input, textarea, select, [contenteditable]'));
      if (isTyping) {
        return;
      }
      if (event.key === 'ArrowLeft') {
        step(-1);
      }
      if (event.key === 'ArrowRight') {
        step(1);
      }
    }
    addEventListener('keydown', onKeyDown);
    return () => removeEventListener('keydown', onKeyDown);
  });
}
