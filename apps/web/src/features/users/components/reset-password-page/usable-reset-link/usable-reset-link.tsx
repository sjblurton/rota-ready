import type { ResetTokenLink } from '@/features/users/utils/reset-password-link/reset-password-link';
import { NewPasswordForm } from './new-password-form/new-password-form';
import { useSaveNewPassword } from './use-save-new-password/use-save-new-password';

export function UsableResetLink({ link }: { link: ResetTokenLink }) {
  const saveNewPassword = useSaveNewPassword(link);
  return <NewPasswordForm save={saveNewPassword} />;
}
