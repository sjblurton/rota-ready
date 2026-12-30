export const BREAK = { fail: 'fail', hang: 'hang' } as const;
export const REQUESTS = { all: 'all', loading: 'loading', saving: 'saving' } as const;

export type Breakage = {
  how: (typeof BREAK)[keyof typeof BREAK];
  which: (typeof REQUESTS)[keyof typeof REQUESTS];
};

type DataRequest = {
  request: () => { method: () => string; url: () => string };
  fallback: () => Promise<void>;
  abort: (errorCode: string) => Promise<void>;
};

const LOADING_METHODS = new Set(['GET', 'HEAD']);

// The app asks who is signed in with a PUT, so breaking it with the saves would take the whole page away.
const LOADING_BY_WRITING = new Set(['/api/me']);

function requestsOf(request: ReturnType<DataRequest['request']>) {
  const isLoading = LOADING_METHODS.has(request.method()) || LOADING_BY_WRITING.has(new URL(request.url()).pathname);
  return isLoading ? REQUESTS.loading : REQUESTS.saving;
}

export function outage() {
  let broken: Breakage | undefined;
  let held: DataRequest[] = [];

  return {
    handle: async (route: DataRequest) => {
      if (!broken || (broken.which !== REQUESTS.all && broken.which !== requestsOf(route.request()))) {
        return route.fallback();
      }
      if (broken.how === BREAK.hang) {
        held.push(route);
        return;
      }
      return route.abort('failed');
    },
    breakRequests: (breakage: Breakage) => {
      broken = breakage;
    },
    mend: async () => {
      broken = undefined;
      const hung = held;
      held = [];
      await Promise.all(hung.map((route) => route.abort('failed').catch(() => undefined)));
    },
    isBroken: () => broken !== undefined,
  };
}
