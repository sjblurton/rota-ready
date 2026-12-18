import { createFileRoute } from '@tanstack/react-router';
import { GettingStartedPage } from '@/features/help/components/getting-started-page/getting-started-page';
import { myVenuesQuery } from '@/features/venues/queries/venue-queries/venue-queries';
import { accessToken } from '@/lib/supabase/supabase';

export const Route = createFileRoute('/help/')({
  beforeLoad: async () => ({ loggedIn: Boolean(await accessToken()) }),
  loader: ({ context }) =>
    context.loggedIn ? context.queryClient.query(myVenuesQuery).catch(() => undefined) : undefined,
  component: HelpPage,
});

function HelpPage() {
  const { loggedIn } = Route.useRouteContext();
  return <GettingStartedPage loggedIn={loggedIn} />;
}
