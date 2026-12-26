import { createFileRoute, useLocation } from '@tanstack/react-router';
import { ResetPasswordPage } from '@/features/users/components/reset-password-page/reset-password-page';
import { takeResetLinkOutOfAddress } from '@/features/users/utils/reset-password-link/reset-password-link';

export const Route = createFileRoute('/reset-password')({
  beforeLoad: takeResetLinkOutOfAddress,
  component: ResetPasswordRoute,
});

function ResetPasswordRoute() {
  const link = useLocation({ select: (location) => location.state.resetPassword });
  return <ResetPasswordPage link={link} />;
}
