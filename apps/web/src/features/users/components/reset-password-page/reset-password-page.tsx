import type { ResetPasswordLink } from '@/features/users/utils/reset-password-link/reset-password-link';
import { ForgotPasswordPage } from '@/features/users/components/forgot-password-page/forgot-password-page';
import { UsableResetLink } from './usable-reset-link/usable-reset-link';

export function ResetPasswordPage({ link }: { link: ResetPasswordLink | undefined }) {
  if (!link || link === 'expired') {
    return <ForgotPasswordPage isAfterExpiredLink />;
  }
  return <UsableResetLink link={link} />;
}
