import type { StaffApp } from '@rota-ready/shared';
import { isIphone } from '../is-iphone/is-iphone';
import { IphoneAppHead } from './iphone-app-head/iphone-app-head';

export function StaffAppHead({ app }: { app: StaffApp }) {
  if (isIphone()) {
    return <IphoneAppHead app={app} />;
  }
  return <link rel="manifest" href={`/api/staff-apps/${app.id}/manifest`} crossOrigin="use-credentials" />;
}
