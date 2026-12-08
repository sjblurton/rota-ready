import { createFileRoute, redirect } from '@tanstack/react-router';
import { OnboardingPage } from '@/features/venues/onboarding-page';
import { myVenuesQuery } from '@/features/venues/venue-queries';

export const Route = createFileRoute('/_authenticated/onboarding')({
  beforeLoad: async ({ context }) => {
    const [venue] = await context.queryClient.query(myVenuesQuery);
    if (venue) throw redirect({ to: '/venues/$venueId', params: { venueId: venue.id } });
  },
  component: OnboardingPage,
});
