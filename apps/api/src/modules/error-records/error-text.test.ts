import { describe, expect, it } from 'vitest';
import { withoutChangingValues } from './error-text.js';

describe('withoutChangingValues', () => {
  const SAME_ERROR_BOTH_TIMES: [string, string][] = [
    [
      'Failed to fetch dynamically imported module: https://rotaready.dev/assets/RotaPage-Dk3j9Xq2.js',
      'Failed to fetch dynamically imported module: https://rotaready.dev/assets/RotaPage-aB7_x0Lm.js',
    ],
    ['Shift 5f2c9d1e-3b7a-4c68-9e0d-1a2b3c4d5e6f not found', 'Shift 0a1b2c3d-4e5f-4a6b-8c7d-9e0f1a2b3c4d not found'],
    ['Invalid week starting 2026-12-14', 'Invalid week starting 2027-01-04'],
    ['Failed at 2026-12-21T09:30:15.123Z', 'Failed at 2026-12-22T17:02:01Z'],
    ['Request 1766309415123 timed out', 'Request 1766395801999 timed out'],
    ['Venue 48213 has no hours', 'Venue 99120 has no hours'],
  ];

  describe.each(SAME_ERROR_BOTH_TIMES)('when the message is "%s"', (first, second) => {
    it('matches the same error with other values', () => {
      expect(withoutChangingValues(first)).toBe(withoutChangingValues(second));
    });
  });

  const DIFFERENT_ERRORS: [string, string][] = [
    ['GET /api/venues/:id/rota failed with 500', 'GET /api/venues/:id/rota failed with 502'],
    ['Cannot read properties of undefined', 'Cannot read properties of null'],
    ["Cannot read properties of undefined (reading 'name')", "Cannot read properties of undefined (reading 'id')"],
  ];

  describe.each(DIFFERENT_ERRORS)('when the messages are "%s" and "%s"', (first, second) => {
    it('keeps them apart', () => {
      expect(withoutChangingValues(first)).not.toBe(withoutChangingValues(second));
    });
  });
});
