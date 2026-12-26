import { createClient } from '@supabase/supabase-js';

const hashOnArrival = typeof location === 'undefined' ? '' : location.hash.slice(1);
export const isOpenedFromSupabaseRecoveryLink = new URLSearchParams(hashOnArrival).get('type') === 'recovery';

export const supabase = createClient(
  import.meta.env.VITE_SUPABASE_URL,
  import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY,
);

export async function accessToken(): Promise<string | undefined> {
  const { data } = await supabase.auth.getSession();
  return data.session?.access_token;
}
