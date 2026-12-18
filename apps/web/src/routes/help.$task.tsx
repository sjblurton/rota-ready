import { createFileRoute } from '@tanstack/react-router';
import { HelpTaskPage } from '@/features/help/components/help-task-page/help-task-page';
import { myVenuesQuery } from '@/features/venues/queries/venue-queries/venue-queries';
import { accessToken } from '@/lib/supabase/supabase';

export const Route = createFileRoute('/help/$task')({
  beforeLoad: async () => ({ loggedIn: Boolean(await accessToken()) }),
  loader: ({ context }) =>
    context.loggedIn ? context.queryClient.query(myVenuesQuery).catch(() => undefined) : undefined,
  component: HelpTaskRoute,
});

function HelpTaskRoute() {
  const { loggedIn } = Route.useRouteContext();
  const { task } = Route.useParams();
  return <HelpTaskPage loggedIn={loggedIn} slug={task} />;
}
