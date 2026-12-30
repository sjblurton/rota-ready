export const BREAK = { fail: 'fail', hang: 'hang' } as const;
export const REQUESTS = { loading: 'loading', saving: 'saving' } as const;

export type Breakage = {
  how: (typeof BREAK)[keyof typeof BREAK];
  which: (typeof REQUESTS)[keyof typeof REQUESTS];
};

type DataRequest = {
  request: () => { method: () => string };
  fallback: () => Promise<void>;
  abort: (errorCode: string) => Promise<void>;
};

const LOADING_METHODS = new Set(['GET', 'HEAD']);

const requestsOf = (method: string) => (LOADING_METHODS.has(method) ? REQUESTS.loading : REQUESTS.saving);

export function outage() {
  let broken: Breakage | undefined;
  let held: DataRequest[] = [];

  return {
    handle: async (route: DataRequest) => {
      if (broken?.which !== requestsOf(route.request().method())) {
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
