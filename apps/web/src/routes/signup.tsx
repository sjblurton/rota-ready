import { createFileRoute } from '@tanstack/react-router';
import { SignupPage } from '@/features/users/components/signup-page/signup-page';
import { redirectIfLoggedIn } from '@/features/users/utils/redirect-if-logged-in/redirect-if-logged-in';

export const Route = createFileRoute('/signup')({
  beforeLoad: redirectIfLoggedIn,
  component: SignupPage,
});
