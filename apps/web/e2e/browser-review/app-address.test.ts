import { describe, expect, it } from 'vitest';
import { isAppPage } from './app-address.ts';

const app = 'http://localhost:4000';

describe.each(['/', '/login', '/venues/1/rota/2026-12-28', '/s/abc.def-ghi'])('when the address is %s', (path) => {
  it('can be opened', () => {
    expect(isAppPage({ address: `${app}${path}`, appUrl: app })).toBe(true);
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
  it('cannot be opened', () => {
    expect(isAppPage({ address, appUrl: app })).toBe(false);
  });
});
