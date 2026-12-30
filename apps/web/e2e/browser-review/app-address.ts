const NOT_A_PAGE = /^\/(?:src|api|node_modules|e2e|@[^/]*)(?:\/|$)|\.(?:[cm]?[jt]sx?|json|css|map|md|html)$/i;

type IsAppPageArguments = { address: string; appUrl: string };

export function isAppPage({ address, appUrl }: IsAppPageArguments) {
  const { origin, pathname } = new URL(address);
  return origin === new URL(appUrl).origin && !NOT_A_PAGE.test(decodeURIComponent(pathname));
}

type RoutedRequest = {
  request: () => { resourceType: () => string; url: () => string };
  continue: () => Promise<void>;
  abort: (errorCode: string) => Promise<void>;
};

type KeepToAppArguments = { appUrl: string; onBlocked: () => void };

export function keepToApp({ appUrl, onBlocked }: KeepToAppArguments) {
  return (route: RoutedRequest) => {
    const request = route.request();
    const isShowable = request.resourceType() !== 'document' || isAppPage({ address: request.url(), appUrl });
    if (!isShowable) {
      onBlocked();
      return route.abort('aborted');
    }
    return route.continue();
  };
}

type AddressesToReopenArguments = { open: string[]; appUrl: string };

export function addressesToReopen({ open, appUrl }: AddressesToReopenArguments) {
  const pages = open.filter((address) => isAppPage({ address, appUrl }));
  return pages.length > 0 ? pages : [appUrl];
}
