import { createFileRoute, Outlet, redirect } from '@tanstack/react-router';
import { FullPageLoadError } from '@/components/full-page-load-error';
import { AuthenticatedLayout } from '@/features/users/authenticated-layout';
import { bootstrapCurrentUserQuery } from '@/features/users/current-user';
import { accessToken } from '@/lib/supabase';

export const Route = createFileRoute('/_authenticated')({
  beforeLoad: async ({ context }) => {
    if (!(await accessToken())) throw redirect({ to: '/login' });
    const currentUser = await context.queryClient.query(bootstrapCurrentUserQuery);
    return { currentUser };
  },
  errorComponent: FullPageLoadError,
  component: AuthenticatedRoute,
});

function AuthenticatedRoute() {
  const { currentUser } = Route.useRouteContext();
  return (
    <AuthenticatedLayout email={currentUser.email}>
      <Outlet />
    </AuthenticatedLayout>
  );
}
