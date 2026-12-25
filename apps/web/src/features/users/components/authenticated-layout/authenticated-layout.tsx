import { useQueryClient } from '@tanstack/react-query';
import { useNavigate } from '@tanstack/react-router';
import type { ReactNode } from 'react';
import { toast } from 'sonner';
import { AppHeader } from './app-header/app-header';
import { PhoneHeader } from './phone-header/phone-header';
import { usePhoneLayout } from '@/lib/phone-layout/phone-layout';
import { supabase } from '@/lib/supabase/supabase';

type AuthenticatedLayoutProps = { email?: string; children: ReactNode };

export function AuthenticatedLayout({ email, children }: AuthenticatedLayoutProps) {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const isPhone = usePhoneLayout();
  const Header = isPhone ? PhoneHeader : AppHeader;

  async function logOut() {
    await supabase.auth.signOut();
    await navigate({ to: '/login' });
    queryClient.clear();
    toast.dismiss();
  }

  return (
    <>
      <Header email={email} onLogOut={() => void logOut()} />
      {children}
    </>
  );
}
