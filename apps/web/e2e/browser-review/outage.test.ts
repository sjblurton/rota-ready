import { beforeEach, describe, expect, it } from 'vitest';
import { BREAK, isBreakable, outage, REQUESTS } from './outage.ts';

let happened: string[];
let isOffline: boolean;

function started() {
  isOffline = false;
  return outage({ setOffline: (isSetOffline) => Promise.resolve(void (isOffline = isSetOffline)) });
}

type RequestArguments = { method: string; path?: string };

function request({ method, path = '/api/shifts' }: RequestArguments) {
  return {
    request: () => ({ method: () => method, url: () => `http://localhost:4000${path}` }),
    fallback: () => Promise.resolve(void happened.push('went through')),
    abort: () => Promise.resolve(void happened.push('dropped')),
  };
}

describe('when nothing is broken', () => {
  beforeEach(async () => {
    happened = [];
    await started().handle(request({ method: 'POST' }));
  });

  it('lets a request through', () => {
    expect(happened).toEqual(['went through']);
  });
});

describe.each([
  { which: REQUESTS.saving, method: 'POST' },
  { which: REQUESTS.saving, method: 'DELETE' },
  { which: REQUESTS.loading, method: 'GET' },
])('when $which requests fail and a $method is made', ({ which, method }) => {
  beforeEach(async () => {
    happened = [];
    const broken = started();
    await broken.breakRequests({ how: BREAK.fail, which });
    await broken.handle(request({ method }));
  });

  it('drops it', () => {
    expect(happened).toEqual(['dropped']);
  });
});

describe.each([
  { which: REQUESTS.saving, method: 'GET' },
  { which: REQUESTS.loading, method: 'POST' },
])('when $which requests fail and a $method is made', ({ which, method }) => {
  beforeEach(async () => {
    happened = [];
    const broken = started();
    await broken.breakRequests({ how: BREAK.fail, which });
    await broken.handle(request({ method }));
  });

  it('lets it through', () => {
    expect(happened).toEqual(['went through']);
  });
});

describe('when requests hang', () => {
  beforeEach(async () => {
    happened = [];
    const broken = started();
    await broken.breakRequests({ how: BREAK.hang, which: REQUESTS.saving });
    await broken.handle(request({ method: 'POST' }));
  });

  it('gives no answer', () => {
    expect(happened).toEqual([]);
  });
});

describe('when requests are mended after one hung', () => {
  beforeEach(async () => {
    happened = [];
    const broken = started();
    await broken.breakRequests({ how: BREAK.hang, which: REQUESTS.saving });
    await broken.handle(request({ method: 'POST' }));
    await broken.mend();
  });

  it('drops the hung one, so nothing is saved late', () => {
    expect(happened).toEqual(['dropped']);
  });
});

describe('when requests are mended after failing', () => {
  beforeEach(async () => {
    happened = [];
    const broken = started();
    await broken.breakRequests({ how: BREAK.fail, which: REQUESTS.saving });
    await broken.mend();
    await broken.handle(request({ method: 'POST' }));
  });

  it('lets the next one through', () => {
    expect(happened).toEqual(['went through']);
  });
});

describe('when saving requests fail and the app loads who is signed in by writing', () => {
  beforeEach(async () => {
    happened = [];
    const broken = started();
    await broken.breakRequests({ how: BREAK.fail, which: REQUESTS.saving });
    await broken.handle(request({ method: 'PUT', path: '/api/me' }));
  });

  it('lets it through, so no page is lost that would have loaded', () => {
    expect(happened).toEqual(['went through']);
  });
});

describe('when loading requests fail and the app loads who is signed in by writing', () => {
  beforeEach(async () => {
    happened = [];
    const broken = started();
    await broken.breakRequests({ how: BREAK.fail, which: REQUESTS.loading });
    await broken.handle(request({ method: 'PUT', path: '/api/me' }));
  });

  it('drops it', () => {
    expect(happened).toEqual(['dropped']);
  });
});

describe.each(['GET', 'POST'])('when all requests fail and a %s is made', (method) => {
  beforeEach(async () => {
    happened = [];
    const broken = started();
    await broken.breakRequests({ how: BREAK.fail, which: REQUESTS.all });
    await broken.handle(request({ method }));
  });

  it('drops it', () => {
    expect(happened).toEqual(['dropped']);
  });
});

describe.each([
  { path: '/venues/1/departments/2/rotas/2027-01-04/rest-warnings', what: 'asks for rest warnings' },
  { path: '/auth/v1/token?grant_type=refresh_token', what: 'renews the sign-in' },
])('when loading requests fail and the app $what', ({ path }) => {
  beforeEach(async () => {
    happened = [];
    const broken = started();
    await broken.breakRequests({ how: BREAK.fail, which: REQUESTS.loading });
    await broken.handle(request({ method: 'POST', path: `/api${path}` }));
  });

  it('drops it', () => {
    expect(happened).toEqual(['dropped']);
  });
});

describe('when saving requests fail and somebody signs in', () => {
  beforeEach(async () => {
    happened = [];
    const broken = started();
    await broken.breakRequests({ how: BREAK.fail, which: REQUESTS.saving });
    await broken.handle(request({ method: 'POST', path: '/auth/v1/token?grant_type=password' }));
  });

  it('drops it', () => {
    expect(happened).toEqual(['dropped']);
  });
});

describe.each(['http://localhost:4000/api/shifts', 'http://localhost:54321/auth/v1/signup'])(
  'when the app sends to %s',
  (address) => {
    let canBreak: boolean;

    beforeEach(() => {
      canBreak = isBreakable(new URL(address));
    });

    it('can be broken', () => {
      expect(canBreak).toBe(true);
    });
  },
);

describe('when the app loads one of its own files', () => {
  let canBreak: boolean;

  beforeEach(() => {
    canBreak = isBreakable(new URL('http://localhost:4000/src/lib/api/api.ts'));
  });

  it('leaves it alone', () => {
    expect(canBreak).toBe(false);
  });
});

describe('when every request is made to fail', () => {
  beforeEach(async () => {
    await started().breakRequests({ how: BREAK.fail, which: REQUESTS.all });
  });

  it('takes the browser offline', () => {
    expect(isOffline).toBe(true);
  });
});

describe.each([
  { how: BREAK.hang, which: REQUESTS.all },
  { how: BREAK.fail, which: REQUESTS.server },
  { how: BREAK.fail, which: REQUESTS.saving },
])('when $which requests are made to $how', (breakage) => {
  beforeEach(async () => {
    await started().breakRequests(breakage);
  });

  it('leaves the browser online', () => {
    expect(isOffline).toBe(false);
  });
});

describe('when a lost connection is mended', () => {
  beforeEach(async () => {
    const broken = started();
    await broken.breakRequests({ how: BREAK.fail, which: REQUESTS.all });
    await broken.mend();
  });

  it('puts the browser back online', () => {
    expect(isOffline).toBe(false);
  });
});

describe.each(['GET', 'POST'])('when the server cannot be reached and a %s is made', (method) => {
  beforeEach(async () => {
    happened = [];
    const broken = started();
    await broken.breakRequests({ how: BREAK.fail, which: REQUESTS.server });
    await broken.handle(request({ method }));
  });

  it('drops it', () => {
    expect(happened).toEqual(['dropped']);
  });
});

describe.each([REQUESTS.saving, REQUESTS.server])('when a hung save is followed by failing %s requests', (which) => {
  beforeEach(async () => {
    happened = [];
    const broken = started();
    await broken.breakRequests({ how: BREAK.hang, which: REQUESTS.saving });
    await broken.handle(request({ method: 'POST' }));
    await broken.breakRequests({ how: BREAK.fail, which });
  });

  it('drops the hung one, so it is not blamed on the new breakage', () => {
    expect(happened).toEqual(['dropped']);
  });
});
