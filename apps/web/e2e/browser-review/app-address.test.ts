import { beforeEach, describe, expect, it, vi } from 'vitest';
import { addressesToReopen, isAppPage, keepToApp } from './app-address.ts';

const app = 'http://localhost:4000';

describe.each(['/', '/login', '/venues/1/rota/2026-12-28', '/s/abc.def-ghi'])('when the address is %s', (path) => {
  let isShown: boolean;

  beforeEach(() => {
    isShown = isAppPage({ address: `${app}${path}`, appUrl: app });
  });

  it('can be opened', () => {
    expect(isShown).toBe(true);
  });
});

describe.each([
  `${app}/src/main.tsx`,
  `${app}/@fs/home/rota-ready/AGENTS.md`,
  `${app}/node_modules/react/index.js`,
  `${app}/package.json`,
  `${app}/%73rc/main`,
  `${app}/api/venues`,
  'about:blank',
  'http://localhost:54323/project',
  'https://github.com/sjblurton/rota-ready',
  'file:///etc/hostname',
])('when the address is %s', (address) => {
  let isShown: boolean;

  beforeEach(() => {
    isShown = isAppPage({ address, appUrl: app });
  });

  it('cannot be opened', () => {
    expect(isShown).toBe(false);
  });
});

describe.each([
  { asked: 'a page outside the app', resourceType: 'document', url: 'https://github.com/sjblurton', blocked: true },
  { asked: 'a source file of the app', resourceType: 'document', url: `${app}/src/main.tsx`, blocked: true },
  { asked: 'a page of the app', resourceType: 'document', url: `${app}/login`, blocked: false },
  { asked: 'a script the page loads', resourceType: 'script', url: `${app}/src/main.tsx`, blocked: false },
])('when the browser asks for $asked', ({ resourceType, url, blocked }) => {
  const route = { continue: vi.fn(), abort: vi.fn() };
  const onBlocked = vi.fn();

  beforeEach(async () => {
    vi.clearAllMocks();
    await keepToApp({ appUrl: app, onBlocked })({
      ...route,
      request: () => ({ resourceType: () => resourceType, url: () => url }),
    });
  });

  it(`${blocked ? 'blocks' : 'allows'} it`, () => {
    expect([route.abort.mock.calls.length, route.continue.mock.calls.length]).toEqual(blocked ? [1, 0] : [0, 1]);
  });

  it(`${blocked ? 'tells' : 'does not tell'} the reviewer`, () => {
    expect(onBlocked).toHaveBeenCalledTimes(blocked ? 1 : 0);
  });
});

describe.each([
  ['an error page alone', ['chrome-error://chromewebdata/'], [app]],
  ['a page of the app and an error page', [`${app}/login`, 'chrome-error://chromewebdata/'], [`${app}/login`]],
])('when the tabs hold %s', (_what, open, addresses) => {
  let reopened: string[];

  beforeEach(() => {
    reopened = addressesToReopen({ open, appUrl: app });
  });

  it('reopens a page of the app', () => {
    expect(reopened).toEqual(addresses);
  });
});
