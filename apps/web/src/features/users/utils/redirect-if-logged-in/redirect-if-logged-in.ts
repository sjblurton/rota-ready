import { redirect } from '@tanstack/react-router';
import { returnPath } from '@/features/users/utils/return-path/return-path';
import { accessToken } from '@/lib/supabase/supabase';

export async function redirectIfLoggedIn({ search }: { search: { returnTo?: string | undefined } }) {
  if (!(await accessToken())) {
    return;
  }
  const path = returnPath({ returnTo: search.returnTo, origin: location.origin });
  if (path) {
    throw redirect({ href: path });
  }
  throw redirect({ to: '/' });
}
