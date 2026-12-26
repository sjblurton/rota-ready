import { useRouter } from '@tanstack/react-router';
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

  return async () => {
    await router.invalidate();
    requestAnimationFrame(focusTheAnswer);
  };
}
