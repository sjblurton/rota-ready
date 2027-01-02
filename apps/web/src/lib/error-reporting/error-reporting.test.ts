import { describe, expect, it } from 'vitest';
import { screenPattern, venueIdOrNull } from './error-reporting';

const VENUE_ID = '2f1b6f0e-6a3c-4d39-9a4e-0c8f3b1d2e5a';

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
