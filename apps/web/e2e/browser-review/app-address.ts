const NOT_A_PAGE = /^\/(?:src|api|node_modules|e2e|@[^/]*)(?:\/|$)|\.(?:[cm]?[jt]sx?|json|css|map|md|html)$/i;

type IsAppPageArguments = { address: string; appUrl: string };

export function isAppPage({ address, appUrl }: IsAppPageArguments) {
  const { origin, pathname } = new URL(address);
  return origin === new URL(appUrl).origin && !NOT_A_PAGE.test(decodeURIComponent(pathname));
}
