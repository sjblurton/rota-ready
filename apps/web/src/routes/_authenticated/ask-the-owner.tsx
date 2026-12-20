import { createFileRoute, redirect } from '@tanstack/react-router';
import { FullPageLoadError } from '@/components/full-page-load-error/full-page-load-error';
import { ManagerWaitingPage } from '@/features/venues/components/manager-waiting-page/manager-waiting-page';
import { landingForVenue } from '@/features/venues/utils/venue-landing/venue-landing';
import { myVenuesQuery } from '@/features/venues/queries/venue-queries/venue-queries';

export const Route = createFileRoute('/_authenticated/ask-the-owner')({
  beforeLoad: async ({ context }) => {
    const [venue] = await context.queryClient.query({ ...myVenuesQuery, staleTime: 0 });
    if (venue?.memberRole !== 'manager') {
      throw redirect({ to: '/onboarding' });
    }
    const landing = await landingForVenue(context.queryClient, venue);
    if (landing.to !== '/ask-the-owner') {
      throw redirect(landing);
    }
    return { venue };
  },
  errorComponent: FullPageLoadError,
  component: AskTheOwnerRoute,
});

function AskTheOwnerRoute() {
  const { venue } = Route.useRouteContext();
  return <ManagerWaitingPage venue={venue} />;
}
