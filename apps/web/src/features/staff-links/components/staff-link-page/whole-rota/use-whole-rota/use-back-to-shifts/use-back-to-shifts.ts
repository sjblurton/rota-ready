import { useCanGoBack, useNavigate, useRouter } from '@tanstack/react-router';

export function useBackToShifts() {
  const router = useRouter();
  const canGoBack = useCanGoBack();
  const navigate = useNavigate();

  return function backToShifts() {
    if (canGoBack) {
      router.history.back();
      return;
    }
    void navigate({ to: '.', search: {}, replace: true });
  };
}
