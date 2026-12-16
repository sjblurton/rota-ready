import { createFileRoute } from '@tanstack/react-router';
import { ConfirmEmailPage } from '@/features/users/components/confirm-email-page/confirm-email-page';
import { redirectIfLoggedIn } from '@/features/users/utils/redirect-if-logged-in/redirect-if-logged-in';

export const Route = createFileRoute('/confirm-email')({
  beforeLoad: redirectIfLoggedIn,
  component: ConfirmEmailPage,
});
