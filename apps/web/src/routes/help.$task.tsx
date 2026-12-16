import { createFileRoute } from '@tanstack/react-router';
import { HelpTaskPage } from '@/features/help/components/help-task-page/help-task-page';
import { accessToken } from '@/lib/supabase/supabase';

export const Route = createFileRoute('/help/$task')({
  beforeLoad: async () => ({ loggedIn: Boolean(await accessToken()) }),
  component: HelpTaskRoute,
});

function HelpTaskRoute() {
  const { loggedIn } = Route.useRouteContext();
  const { task } = Route.useParams();
  return <HelpTaskPage loggedIn={loggedIn} slug={task} />;
}
