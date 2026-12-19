import { describe, expect, it } from 'vitest';
import { apiPathPattern, browserOf, screenPattern, venueIdOrNull, withoutToken } from './error-reporting';

const VENUE_ID = '2f1b6f0e-6a3c-4d39-9a4e-0c8f3b1d2e5a';

describe('apiPathPattern', () => {
  describe.each([
    ['a Venue path with ids', `/api/venues/${VENUE_ID}/roles/${VENUE_ID}/archive`, '/api/venues/:id/roles/:id/archive'],
    ['a week start', `/api/venues/${VENUE_ID}/rotas/2026-12-14/statuses`, '/api/venues/:id/rotas/:date/statuses'],
    ['a query string', `/api/venues/${VENUE_ID}/roles?archived=true`, '/api/venues/:id/roles'],
    ['a Staff Link token', '/api/staff-links/Zk3x9QpL2mVb7Rt', '/api/staff-links/:token'],
    ['a path with no ids', '/api/me', '/api/me'],
  ])('when the path has %s', (_name, path, expected) => {
    it('keeps the words and strips the rest', () => {
      expect(apiPathPattern(path)).toBe(expected);
    });
  });
});

describe('screenPattern', () => {
  describe('when the route path has parameters', () => {
    it('writes them as :names', () => {
      expect(screenPattern('/venues/$venueId/rota/$weekStart')).toBe('/venues/:venueId/rota/:weekStart');
    });
  });

  describe('when the route path ends in a slash', () => {
    it('drops the slash', () => {
      expect(screenPattern('/venues/$venueId/')).toBe('/venues/:venueId');
    });
  });

  describe('when the route is the home page', () => {
    it('keeps the slash', () => {
      expect(screenPattern('/')).toBe('/');
    });
  });
});

describe('venueIdOrNull', () => {
  describe.each([
    ['a Venue id', VENUE_ID, VENUE_ID],
    ['text that is not an id', 'the-crown', null],
    ['nothing', undefined, null],
  ])('when given %s', (_name, value, expected) => {
    it('returns what the API will accept', () => {
      expect(venueIdOrNull(value)).toBe(expected);
    });
  });
});

describe('browserOf', () => {
  describe.each([
    ['Chrome', 'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 Chrome/131.0.0.0 Safari/537.36', 'Chrome 131'],
    ['Edge', 'Mozilla/5.0 AppleWebKit/537.36 Chrome/131.0.0.0 Safari/537.36 Edg/131.0.0.0', 'Edge 131'],
    ['Firefox', 'Mozilla/5.0 (X11; Linux x86_64; rv:133.0) Gecko/20100101 Firefox/133.0', 'Firefox 133'],
    ['Safari', 'Mozilla/5.0 (Macintosh) AppleWebKit/605.1.15 Version/18.1 Safari/605.1.15', 'Safari 18'],
    ['something else', 'curl/8.0', 'Other'],
  ])('when the user agent is %s', (_name, userAgent, expected) => {
    it('names the browser and its major version', () => {
      expect(browserOf(userAgent)).toBe(expected);
    });
  });
});

describe('withoutToken', () => {
  describe('when a Staff Link token is in the text', () => {
    it('replaces the raw and the encoded token, so no part of it is left to truncate', () => {
      const text = `at /s/abc/def and /s/abc%2Fdef`;
      expect(withoutToken({ text, token: 'abc/def' })).toBe('at /s/:token and /s/:token');
    });
  });

  describe('when the page is not a Staff Link page', () => {
    it('leaves the text alone', () => {
      expect(withoutToken({ text: 'at /s/abc', token: null })).toBe('at /s/abc');
    });
  });
});
