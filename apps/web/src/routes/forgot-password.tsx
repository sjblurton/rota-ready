import { createFileRoute } from '@tanstack/react-router';
import { ForgotPasswordPage } from '@/features/users/components/forgot-password-page/forgot-password-page';
import { redirectIfLoggedIn } from '@/features/users/utils/redirect-if-logged-in/redirect-if-logged-in';

export const Route = createFileRoute('/forgot-password')({
  beforeLoad: redirectIfLoggedIn,
  component: ForgotPasswordPage,
});
