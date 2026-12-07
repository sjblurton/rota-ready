import { useQueryClient } from '@tanstack/react-query';
import { useNavigate } from '@tanstack/react-router';
import type { ReactNode } from 'react';
import { AppHeader } from '@/features/users/app-header';
import { HealthStatus } from '@/components/health-status';
import { supabase } from '@/lib/supabase';

export function AuthenticatedLayout({ email, children }: { email: string; children: ReactNode }) {
  const navigate = useNavigate();
  const queryClient = useQueryClient();

  async function logOut() {
    await supabase.auth.signOut();
    await navigate({ to: '/login' });
    queryClient.clear();
  }

  return (
    <>
      <AppHeader email={email} onLogOut={logOut} />
      {children}
      <footer className="mx-auto flex max-w-app px-6 pb-6 sm:px-10">
        <HealthStatus />
      </footer>
    </>
  );
}
