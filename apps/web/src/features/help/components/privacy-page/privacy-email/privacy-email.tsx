import type { ReactNode } from 'react';

const PRIVACY_EMAIL = 'privacy@rotaready.dev';

export function PrivacyEmail({ children }: { children?: ReactNode }) {
  return (
    <a href={`mailto:${PRIVACY_EMAIL}`} className="underline underline-offset-4">
      {children}
    </a>
  );
}
