import { createFileRoute } from '@tanstack/react-router';
import { GettingStartedPage } from '@/features/help/getting-started-page';
import { accessToken } from '@/lib/supabase';

export const Route = createFileRoute('/help')({
  beforeLoad: async () => ({ loggedIn: Boolean(await accessToken()) }),
  component: HelpPage,
});

function HelpPage() {
  const { loggedIn } = Route.useRouteContext();
  return <GettingStartedPage loggedIn={loggedIn} />;
}
