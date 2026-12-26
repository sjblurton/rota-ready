import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { formMessageOrToast } from '@/features/users/utils/auth-error-message/auth-error-message';
import { passwordResetRequester } from './password-reset-email/password-reset-email';

export function usePasswordResetRequest() {
  const { t } = useTranslation();
  const [sentTo, setSentTo] = useState<string | null>(null);
  const [requester] = useState(passwordResetRequester);

  useEffect(() => requester.close, [requester]);

  function requestReset(email: string) {
    return requester.request({
      email,
      showSent: () => setSentTo(email),
      showFailure: (code) => {
        setSentTo(null);
        formMessageOrToast(t, code);
      },
    });
  }

  return { sentTo, requestReset };
}
