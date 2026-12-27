import { describe, expect, it } from 'vitest';
import { returnPath } from './return-path';

const origin = 'https://rotaready.example';

describe('when the address is a page inside the app', () => {
  const path = returnPath({ returnTo: '/venues/1/rota/2027-01-04?department=2#top', origin });

  it('keeps the path, search and hash', () => {
    expect(path).toBe('/venues/1/rota/2027-01-04?department=2#top');
  });
});

describe.each([
  { scenario: 'another site', returnTo: 'https://evil.example/venues' },
  { scenario: 'another site with no scheme', returnTo: '//evil.example/venues' },
  { scenario: 'another site behind a backslash', returnTo: '/\\evil.example' },
  { scenario: 'another site behind a tab', returnTo: '/\t/evil.example' },
  { scenario: 'a path that resolves to two slashes', returnTo: '/.//evil.example' },
  { scenario: 'a script', returnTo: 'javascript:alert(1)' },
  { scenario: 'this site written in full', returnTo: `${origin}/venues` },
  { scenario: 'not an address at all', returnTo: '//[' },
  { scenario: 'empty', returnTo: '' },
  { scenario: 'missing', returnTo: undefined },
])('when the address is $scenario', ({ returnTo }) => {
  const path = returnPath({ returnTo, origin });

  it('gives no path to return to', () => {
    expect(path).toBeNull();
  });
});
