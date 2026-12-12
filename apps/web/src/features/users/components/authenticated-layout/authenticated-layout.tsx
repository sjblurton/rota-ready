import { useQueryClient } from '@tanstack/react-query';
import { useNavigate } from '@tanstack/react-router';
import type { ReactNode } from 'react';
import { AppHeader } from '@/features/users/components/app-header/app-header';
import { supabase } from '@/lib/supabase/supabase';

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
    </>
  );
}
