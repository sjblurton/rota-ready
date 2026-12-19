import { createFileRoute, redirect } from '@tanstack/react-router';
import { OnboardingPage } from '@/features/venues/components/onboarding-page/onboarding-page';
import { landingForVenue } from '@/features/venues/utils/venue-landing/venue-landing';
import { myVenuesQuery } from '@/features/venues/queries/venue-queries/venue-queries';

export const Route = createFileRoute('/_authenticated/onboarding')({
  beforeLoad: async ({ context }) => {
    const [venue] = await context.queryClient.query(myVenuesQuery);
    if (venue?.memberRole === 'manager') throw redirect({ to: '/ask-the-owner' });
    if (venue) throw redirect(await landingForVenue(context.queryClient, venue.id));
  },
  component: OnboardingPage,
});
