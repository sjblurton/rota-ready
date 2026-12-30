import { beforeEach, describe, expect, it } from 'vitest';
import { BREAK, outage, REQUESTS } from './outage.ts';

let happened: string[];

function request(method: string, path = '/api/shifts') {
  return {
    request: () => ({ method: () => method, url: () => `http://localhost:4000${path}` }),
    fallback: () => Promise.resolve(void happened.push('went through')),
    abort: () => Promise.resolve(void happened.push('dropped')),
  };
}

describe('when nothing is broken', () => {
  beforeEach(async () => {
    happened = [];
    await outage().handle(request('POST'));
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
    const broken = outage();
    broken.breakRequests({ how: BREAK.fail, which });
    await broken.handle(request(method));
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
    const broken = outage();
    broken.breakRequests({ how: BREAK.fail, which });
    await broken.handle(request(method));
  });

  it('lets it through', () => {
    expect(happened).toEqual(['went through']);
  });
});

describe('when requests hang', () => {
  beforeEach(async () => {
    happened = [];
    const broken = outage();
    broken.breakRequests({ how: BREAK.hang, which: REQUESTS.saving });
    await broken.handle(request('POST'));
  });

  it('gives no answer', () => {
    expect(happened).toEqual([]);
  });
});

describe('when requests are mended after one hung', () => {
  beforeEach(async () => {
    happened = [];
    const broken = outage();
    broken.breakRequests({ how: BREAK.hang, which: REQUESTS.saving });
    await broken.handle(request('POST'));
    await broken.mend();
  });

  it('drops the hung one, so nothing is saved late', () => {
    expect(happened).toEqual(['dropped']);
  });
});

describe('when requests are mended after failing', () => {
  beforeEach(async () => {
    happened = [];
    const broken = outage();
    broken.breakRequests({ how: BREAK.fail, which: REQUESTS.saving });
    await broken.mend();
    await broken.handle(request('POST'));
  });

  it('lets the next one through', () => {
    expect(happened).toEqual(['went through']);
  });
});

describe('when saving requests fail and the app loads who is signed in by writing', () => {
  beforeEach(async () => {
    happened = [];
    const broken = outage();
    broken.breakRequests({ how: BREAK.fail, which: REQUESTS.saving });
    await broken.handle(request('PUT', '/api/me'));
  });

  it('lets it through, so no page is lost that would have loaded', () => {
    expect(happened).toEqual(['went through']);
  });
});

describe('when loading requests fail and the app loads who is signed in by writing', () => {
  beforeEach(async () => {
    happened = [];
    const broken = outage();
    broken.breakRequests({ how: BREAK.fail, which: REQUESTS.loading });
    await broken.handle(request('PUT', '/api/me'));
  });

  it('drops it', () => {
    expect(happened).toEqual(['dropped']);
  });
});

describe.each(['GET', 'POST'])('when all requests fail and a %s is made', (method) => {
  beforeEach(async () => {
    happened = [];
    const broken = outage();
    broken.breakRequests({ how: BREAK.fail, which: REQUESTS.all });
    await broken.handle(request(method));
  });

  it('drops it', () => {
    expect(happened).toEqual(['dropped']);
  });
});
