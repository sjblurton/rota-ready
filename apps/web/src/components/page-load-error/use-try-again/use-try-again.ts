import { useRouter } from '@tanstack/react-router';
import type { MouseEvent } from 'react';
import { appContent } from '@/lib/app-content/app-content';

function focusTheAnswer() {
  const content = appContent.current;
  const target =
    content?.querySelector<HTMLElement>('[data-page-message-heading]') ?? content?.querySelector<HTMLElement>('main');
  target?.setAttribute('tabindex', '-1');
  target?.focus();
}

export function useTryAgain() {
  const router = useRouter();

  return async ({ currentTarget: button }: MouseEvent<HTMLButtonElement>) => {
    const pageOfTheButton = router.latestLocation.href;
    await router.invalidate();
    requestAnimationFrame(() => {
      const isSamePage = router.latestLocation.href === pageOfTheButton;
      const isFocusUnmoved = document.activeElement === button || document.activeElement === document.body;
      if (isSamePage && isFocusUnmoved) {
        focusTheAnswer();
      }
    });
  };
}
