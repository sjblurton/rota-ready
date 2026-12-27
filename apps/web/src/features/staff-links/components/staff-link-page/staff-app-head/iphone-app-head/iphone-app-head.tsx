import type { StaffApp } from '@rota-ready/shared';
import { useAppleIcon } from './use-apple-icon/use-apple-icon';

export function IphoneAppHead({ app }: { app: StaffApp }) {
  const icon = useAppleIcon(app.letters);

  return (
    <>
      <meta name="apple-mobile-web-app-capable" content="yes" />
      <meta name="apple-mobile-web-app-title" content={app.name} />
      {icon && <link rel="apple-touch-icon" href={icon} />}
    </>
  );
}
