import { createFileRoute, redirect } from '@tanstack/react-router';
import { FullPageLoadError } from '@/components/full-page-load-error/full-page-load-error';
import { OnboardingPage } from '@/features/venues/components/onboarding-page/onboarding-page';
import { landingForVenue } from '@/features/venues/utils/venue-landing/venue-landing';
import { myVenuesQuery } from '@/features/venues/queries/venue-queries/venue-queries';

export const Route = createFileRoute('/_authenticated/onboarding')({
  beforeLoad: async ({ context }) => {
    const [venue] = await context.queryClient.query(myVenuesQuery);
    if (venue) {
      throw redirect(await landingForVenue(context.queryClient, venue));
    }
  },
  errorComponent: FullPageLoadError,
  component: OnboardingPage,
});
