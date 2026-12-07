import { createFileRoute } from '@tanstack/react-router';
import { SignupPage } from '@/features/users/signup-page';
import { redirectIfLoggedIn } from '@/features/users/redirect-if-logged-in';

export const Route = createFileRoute('/signup')({
  beforeLoad: redirectIfLoggedIn,
  component: SignupPage,
});
