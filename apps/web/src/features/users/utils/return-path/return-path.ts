type ReturnPathArguments = { returnTo: string | undefined; origin: string };

export function returnPath({ returnTo, origin }: ReturnPathArguments) {
  if (!returnTo?.startsWith('/') || !URL.canParse(returnTo, origin)) {
    return null;
  }
  const url = new URL(returnTo, origin);
  if (url.origin !== origin || url.pathname.startsWith('//')) {
    return null;
  }
  return `${url.pathname}${url.search}${url.hash}`;
}
