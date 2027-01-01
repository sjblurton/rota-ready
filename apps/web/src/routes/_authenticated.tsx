import { createFileRoute, Outlet, redirect } from '@tanstack/react-router';
import { AuthenticatedLayout } from '@/features/users/components/authenticated-layout/authenticated-layout';
import { AuthenticatedPageLoadError } from '@/features/users/components/authenticated-page-load-error/authenticated-page-load-error';
import { bootstrapCurrentUserQuery } from '@/features/users/queries/current-user/current-user';
import { accessToken } from '@/lib/supabase/supabase';

export const Route = createFileRoute('/_authenticated')({
  beforeLoad: async ({ context, location }) => {
    if (!(await accessToken())) {
      throw redirect({ to: '/login', search: { returnTo: location.href } });
    }
    const currentUser = await context.queryClient.query(bootstrapCurrentUserQuery);
    return { currentUser };
  },
  codeSplitGroupings: [['component', 'errorComponent']],
  errorComponent: AuthenticatedPageLoadError,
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
