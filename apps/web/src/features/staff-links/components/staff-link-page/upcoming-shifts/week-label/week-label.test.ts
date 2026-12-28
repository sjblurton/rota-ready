import { describe, expect, it } from 'vitest';
import { weekLabel } from './week-label';

describe('when a later Week is in the same year as the first', () => {
  const label = weekLabel({ weekStart: '2026-12-28', firstWeekStart: '2026-12-21' });

  it('writes the weekday, day and month', () => {
    expect(label).toBe('Mon 28 Dec');
  });
});

describe('when a later Week is in the next year', () => {
  const label = weekLabel({ weekStart: '2027-01-04', firstWeekStart: '2026-12-28' });

  it('adds only the year to the same format', () => {
    expect(label).toBe('Mon 4 Jan 2027');
  });
});
