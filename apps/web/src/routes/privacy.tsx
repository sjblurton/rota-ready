import { createFileRoute } from '@tanstack/react-router';
import { PrivacyPage } from '@/features/help/components/privacy-page/privacy-page';
import { accessToken } from '@/lib/supabase/supabase';

export const Route = createFileRoute('/privacy')({
  beforeLoad: async () => ({ loggedIn: Boolean(await accessToken()) }),
  component: PrivacyRoute,
});

function PrivacyRoute() {
  const { loggedIn } = Route.useRouteContext();
  return <PrivacyPage loggedIn={loggedIn} />;
}
