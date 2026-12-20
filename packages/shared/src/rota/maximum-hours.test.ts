import { beforeEach, describe, expect, it } from 'vitest';
import { maximumHoursBreach } from './maximum-hours.js';
import { rotaSchema } from './shift.js';

function shift(startsAt: string, endsAt: string) {
  return { startsAt: new Date(startsAt), endsAt: new Date(endsAt) };
}

const FIVE_EIGHT_HOUR_SHIFTS = ['16', '17', '18', '19', '20'].map((day) =>
  shift(`2026-11-${day}T09:00:00.000Z`, `2026-11-${day}T17:00:00.000Z`),
);

describe('maximumHoursBreach', () => {
  let breach: ReturnType<typeof maximumHoursBreach>;

  describe('when Sam works five 8-hour Shifts', () => {
    describe.each([
      { maximum: 'no Maximum', maximumMinutes: null, expected: null },
      { maximum: 'a Maximum of 40 hours', maximumMinutes: 40 * 60, expected: null },
      {
        maximum: 'a Maximum of 39 hours 45 minutes',
        maximumMinutes: 39 * 60 + 45,
        expected: { workedMinutes: 2400, maximumMinutes: 2385 },
      },
    ])('and has $maximum', ({ maximumMinutes, expected }) => {
      beforeEach(() => {
        breach = maximumHoursBreach(maximumMinutes, FIVE_EIGHT_HOUR_SHIFTS);
      });

      it(expected ? 'reports the 40 hours worked' : 'reports nothing', () => {
        expect(breach).toEqual(expected);
      });
    });
  });

  describe('when an Overnight Shift spans the October clock change', () => {
    beforeEach(() => {
      breach = maximumHoursBreach(8 * 60, [shift('2026-10-24T22:00:00.000Z', '2026-10-25T07:00:00.000Z')]);
    });

    it('counts the real hours worked, 9 rather than the 10 on the clock', () => {
      expect(breach).toEqual({ workedMinutes: 9 * 60, maximumMinutes: 8 * 60 });
    });
  });
});

describe('rotaSchema while the API and the web app run different versions', () => {
  const rotaWithoutHours = {
    weekStart: '2026-11-16',
    status: 'draft',
    rows: [],
    shifts: [],
    removedShifts: [],
    closedDates: [],
    bankHolidays: [],
    restWarnings: [],
    maximumHoursWarnings: [],
    unavailableWarnings: [],
    unavailable: { dates: [], everyWeek: [] },
    closes: [],
  };

  it('accepts a Rota from an API that sends no hours, as having none', () => {
    expect(rotaSchema.parse(rotaWithoutHours).hours).toEqual([]);
  });

  it('accepts a Rota with a field this version does not know', () => {
    expect(rotaSchema.safeParse({ ...rotaWithoutHours, somethingNew: [] }).success).toBe(true);
  });
});
