import { beforeEach, describe, expect, it } from 'vitest';
import { weekToOpen } from './week-to-open';

const venueId = '2f1b6f0e-6a3c-4d39-9a4e-0c8f3b1d2e5a';

describe("when Monday has begun in the Venue's timezone before it has in UTC", () => {
  let opened: ReturnType<typeof weekToOpen>;

  beforeEach(() => {
    opened = weekToOpen(venueId, { now: new Date('2026-06-14T13:00:00Z'), timeZone: 'Pacific/Auckland' });
  });

  it("opens the Venue's new Week", () => {
    expect(opened.weekStart).toBe('2026-06-15');
  });
});
