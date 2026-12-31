export const BREAK = { fail: 'fail', hang: 'hang' } as const;
export const REQUESTS = { all: 'all', server: 'server', loading: 'loading', saving: 'saving' } as const;

export type Breakage = {
  how: (typeof BREAK)[keyof typeof BREAK];
  which: (typeof REQUESTS)[keyof typeof REQUESTS];
};

type DataRequest = {
  request: () => { method: () => string; url: () => string };
  fallback: () => Promise<void>;
  abort: (errorCode: string) => Promise<void>;
};

const BREAKABLE_PATHS = ['/api/', '/auth/v1/'];

const LOADING_METHODS = new Set(['GET', 'HEAD']);

const EVERY_REQUEST = new Set<Breakage['which']>([REQUESTS.all, REQUESTS.server]);

export function isBreakable({ pathname }: URL) {
  return BREAKABLE_PATHS.some((path) => pathname.startsWith(path));
}

function requestsOf(request: ReturnType<DataRequest['request']>) {
  const { pathname, searchParams } = new URL(request.url());
  const isLoading =
    LOADING_METHODS.has(request.method()) ||
    pathname === '/api/me' ||
    pathname.endsWith('/rest-warnings') ||
    searchParams.get('grant_type') === 'refresh_token';
  return isLoading ? REQUESTS.loading : REQUESTS.saving;
}

const isLostConnection = ({ how, which }: Breakage) => how === BREAK.fail && which === REQUESTS.all;

type Network = { setOffline: (isOffline: boolean) => Promise<unknown> };

export function outage({ setOffline }: Network) {
  let broken: Breakage | undefined;
  let held: DataRequest[] = [];
  const isOffline = () => broken !== undefined && isLostConnection(broken);

  async function dropHeld() {
    const hung = held;
    held = [];
    await Promise.all(hung.map((route) => route.abort('failed').catch(() => undefined)));
  }

  return {
    handle: async (route: DataRequest) => {
      if (!broken || (!EVERY_REQUEST.has(broken.which) && broken.which !== requestsOf(route.request()))) {
        return route.fallback();
      }
      if (broken.how === BREAK.hang) {
        held.push(route);
        return;
      }
      return route.abort('failed');
    },
    breakRequests: async (breakage: Breakage) => {
      broken = breakage;
      await dropHeld();
      await setOffline(isOffline());
    },
    mend: async () => {
      broken = undefined;
      await dropHeld();
      await setOffline(false);
    },
    isBroken: () => broken !== undefined,
    isOffline,
  };
}
