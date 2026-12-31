import { isAppPage } from './app-address.ts';

type History = {
  canGoBack: () => Promise<boolean>;
  goBack: () => Promise<unknown>;
  goForward: () => Promise<unknown>;
  url: () => string;
};

const NOWHERE = 'There is nothing to go back to.';

type GoBackInAppArguments = { history: History; appUrl: string };

export async function goBackInApp({ history, appUrl }: GoBackInAppArguments) {
  if (!(await history.canGoBack())) {
    throw new Error(NOWHERE);
  }
  await history.goBack();
  if (isAppPage({ address: history.url(), appUrl })) {
    return;
  }
  await history.goForward();
  throw new Error(NOWHERE);
}
