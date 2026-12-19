import { createFileRoute, redirect } from '@tanstack/react-router';
import { ManagerWaitingPage } from '@/features/venues/components/manager-waiting-page/manager-waiting-page';
import { myVenuesQuery } from '@/features/venues/queries/venue-queries/venue-queries';

export const Route = createFileRoute('/_authenticated/ask-the-owner')({
  beforeLoad: async ({ context }) => {
    const [venue] = await context.queryClient.query(myVenuesQuery);
    if (venue?.memberRole !== 'manager') throw redirect({ to: '/onboarding' });
    return { venue };
  },
  component: AskTheOwnerRoute,
});

function AskTheOwnerRoute() {
  const { venue } = Route.useRouteContext();
  return <ManagerWaitingPage venue={venue} />;
}
