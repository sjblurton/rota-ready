import type { ResetPasswordLink } from '@/features/users/utils/reset-password-link/reset-password-link';
import { ExpiredResetLink } from './expired-reset-link/expired-reset-link';
import { UsableResetLink } from './usable-reset-link/usable-reset-link';

export function ResetPasswordPage({ link }: { link: ResetPasswordLink | undefined }) {
  if (!link || link === 'expired') {
    return <ExpiredResetLink />;
  }
  return <UsableResetLink link={link} />;
}
