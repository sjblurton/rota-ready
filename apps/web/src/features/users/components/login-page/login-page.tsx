import { AuthForm } from '@/features/users/components/auth-form/auth-form';
import { CheckYourEmail } from '@/features/users/components/check-your-email/check-your-email';
import { useLogIn } from './use-log-in/use-log-in';

type LoginPageProps = { sessionEnded: boolean; returnTo: string | undefined };

export function LoginPage({ sessionEnded, returnTo }: LoginPageProps) {
  const { logIn, emailToConfirm, forgetEmailToConfirm } = useLogIn(returnTo);

  if (emailToConfirm) {
    return <CheckYourEmail email={emailToConfirm} reason="triedToLogIn" onUseDifferentEmail={forgetEmailToConfirm} />;
  }

  return <AuthForm mode="logIn" authenticate={logIn} sessionEnded={sessionEnded} />;
}
