import { createFileRoute, redirect } from '@tanstack/react-router';
import { LandingPage } from '@/features/plans/components/landing-page/landing-page';
import { accessToken } from '@/lib/supabase/supabase';

export const Route = createFileRoute('/')({
  beforeLoad: async () => {
    if (await accessToken()) {
      throw redirect({ to: '/onboarding' });
    }
  },
  component: LandingPage,
});
