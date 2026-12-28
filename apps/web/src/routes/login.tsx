import { createFileRoute } from '@tanstack/react-router';
import { z } from 'zod';
import { LoginPage } from '@/features/users/components/login-page/login-page';
import { redirectIfLoggedIn } from '@/features/users/utils/redirect-if-logged-in/redirect-if-logged-in';

const loginSearchSchema = z.object({
  sessionEnded: z.literal(true).optional().catch(undefined),
  returnTo: z.string().optional().catch(undefined),
});

export const Route = createFileRoute('/login')({
  validateSearch: loginSearchSchema,
  beforeLoad: redirectIfLoggedIn,
  component: LoginRoute,
});

function LoginRoute() {
  const { sessionEnded, returnTo } = Route.useSearch();
  return <LoginPage sessionEnded={sessionEnded === true} returnTo={returnTo} />;
}
