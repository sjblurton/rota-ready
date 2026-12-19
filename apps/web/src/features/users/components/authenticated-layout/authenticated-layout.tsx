import { useQueryClient } from '@tanstack/react-query';
import { useNavigate } from '@tanstack/react-router';
import type { ReactNode } from 'react';
import { AppHeader } from './app-header/app-header';
import { supabase } from '@/lib/supabase/supabase';

type AuthenticatedLayoutProps = { email?: string; children: ReactNode };

export function AuthenticatedLayout({ email, children }: AuthenticatedLayoutProps) {
  const navigate = useNavigate();
  const queryClient = useQueryClient();

  async function logOut() {
    await supabase.auth.signOut();
    await navigate({ to: '/login' });
    queryClient.clear();
  }

  return (
    <>
      <AppHeader email={email} onLogOut={() => void logOut()} />
      {children}
    </>
  );
}
