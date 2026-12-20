import { beforeEach, describe, expect, it } from 'vitest';
import { dailyRestBreaches, weeklyRestBreach, type DailyRestBreach } from './rest.js';

const LONDON = 'Europe/London';

interface TestShift {
  id: string;
  startsAt: Date;
  endsAt: Date;
}

function shift(id: string, startsAt: string, endsAt: string): TestShift {
  return { id, startsAt: new Date(startsAt), endsAt: new Date(endsAt) };
}

function idsOf(breaches: DailyRestBreach<TestShift>[]) {
  return breaches.map(({ before, after, restMinutes }) => ({ before: before.id, after: after.id, restMinutes }));
}

describe('dailyRestBreaches', () => {
  let breaches: DailyRestBreach<TestShift>[];

  describe('when a Tuesday Shift starts 10 hours after Monday’s ends', () => {
    beforeEach(() => {
      breaches = dailyRestBreaches([
        shift('tuesday', '2026-11-17T09:00:00.000Z', '2026-11-17T17:00:00.000Z'),
        shift('monday', '2026-11-16T15:00:00.000Z', '2026-11-16T23:00:00.000Z'),
      ]);
    });

    it('reports the Tuesday Shift with 10 hours’ rest after Monday’s', () => {
      expect(idsOf(breaches)).toEqual([{ before: 'monday', after: 'tuesday', restMinutes: 600 }]);
    });
  });

  describe('when a Tuesday Shift starts exactly 11 hours after Monday’s ends', () => {
    beforeEach(() => {
      breaches = dailyRestBreaches([
        shift('monday', '2026-11-16T15:00:00.000Z', '2026-11-16T23:00:00.000Z'),
        shift('tuesday', '2026-11-17T10:00:00.000Z', '2026-11-17T18:00:00.000Z'),
      ]);
    });

    it('reports nothing', () => {
      expect(breaches).toEqual([]);
    });
  });

  describe('when Tuesday is split into lunch and dinner, 12 hours after Monday’s Shift, within 13 hours', () => {
    beforeEach(() => {
      breaches = dailyRestBreaches([
        shift('monday', '2026-11-16T15:00:00.000Z', '2026-11-16T23:00:00.000Z'),
        shift('lunch', '2026-11-17T11:00:00.000Z', '2026-11-17T15:00:00.000Z'),
        shift('dinner', '2026-11-17T18:00:00.000Z', '2026-11-17T23:00:00.000Z'),
      ]);
    });

    it('reports nothing for the 3-hour gap within the working day', () => {
      expect(breaches).toEqual([]);
    });
  });

  describe('when a Monday 22:00 Shift starts 8 hours after a Monday 06:00–14:00 Shift', () => {
    beforeEach(() => {
      breaches = dailyRestBreaches([
        shift('early', '2026-11-16T06:00:00.000Z', '2026-11-16T14:00:00.000Z'),
        shift('late', '2026-11-16T22:00:00.000Z', '2026-11-17T06:00:00.000Z'),
      ]);
    });

    it('reports the late Shift, because the two cannot share one working day', () => {
      expect(idsOf(breaches)).toEqual([{ before: 'early', after: 'late', restMinutes: 480 }]);
    });
  });

  describe('when a Tuesday Shift starts 9 hours after a Monday Overnight Shift ends at 03:00', () => {
    beforeEach(() => {
      breaches = dailyRestBreaches([
        shift('overnight', '2026-11-16T20:00:00.000Z', '2026-11-17T03:00:00.000Z'),
        shift('tuesday', '2026-11-17T12:00:00.000Z', '2026-11-17T20:00:00.000Z'),
      ]);
    });

    it('reports 9 hours’ rest from the end of the Overnight Shift', () => {
      expect(idsOf(breaches)).toEqual([{ before: 'overnight', after: 'tuesday', restMinutes: 540 }]);
    });
  });

  describe('when a Monday Shift starts 7 hours after the previous Week’s Sunday Overnight Shift', () => {
    beforeEach(() => {
      breaches = dailyRestBreaches([
        shift('sunday', '2026-11-15T22:00:00.000Z', '2026-11-16T02:00:00.000Z'),
        shift('monday', '2026-11-16T09:00:00.000Z', '2026-11-16T17:00:00.000Z'),
      ]);
    });

    it('reports the Monday Shift across the Week boundary', () => {
      expect(idsOf(breaches)).toEqual([{ before: 'sunday', after: 'monday', restMinutes: 420 }]);
    });
  });

  describe.each([
    {
      change: 'clocks go forward (29 March 2026)',
      saturday: shift('saturday', '2026-03-28T15:00:00.000Z', '2026-03-28T23:00:00.000Z'),
      sunday: shift('sunday', '2026-03-29T09:00:00.000Z', '2026-03-29T17:00:00.000Z'),
      wallClock: '23:00 to 10:00, 11 hours on the clock',
      expected: [{ before: 'saturday', after: 'sunday', restMinutes: 600 }],
    },
    {
      change: 'clocks go back (25 October 2026)',
      saturday: shift('saturday', '2026-10-24T14:00:00.000Z', '2026-10-24T22:00:00.000Z'),
      sunday: shift('sunday', '2026-10-25T09:00:00.000Z', '2026-10-25T17:00:00.000Z'),
      wallClock: '23:00 to 09:00, 10 hours on the clock',
      expected: [],
    },
  ])('when the $change overnight between Shifts at $wallClock', ({ saturday, sunday, expected }) => {
    beforeEach(() => {
      breaches = dailyRestBreaches([saturday, sunday]);
    });

    it('counts the hours that really pass', () => {
      expect(idsOf(breaches)).toEqual(expected);
    });
  });
});

describe('weeklyRestBreach', () => {
  const WEEK_START = '2026-11-16';
  let breach: { longestRestMinutes: number } | null;

  function dayShifts(dates: string[], startTime: string, endTime: string) {
    return dates.map((date) => shift(date, `${date}T${startTime}:00:00.000Z`, `${date}T${endTime}:00:00.000Z`));
  }

  describe('when the Staff Member works 09:00–17:00 every day of the Week', () => {
    beforeEach(() => {
      breach = weeklyRestBreach({
        weekStart: WEEK_START,
        shiftsOfOneStaffMember: dayShifts(
          ['2026-11-16', '2026-11-17', '2026-11-18', '2026-11-19', '2026-11-20', '2026-11-21', '2026-11-22'],
          '09',
          '17',
        ),
        timeZone: LONDON,
      });
    });

    it('reports their longest rest, 16 hours', () => {
      expect(breach).toEqual({ longestRestMinutes: 960 });
    });
  });

  describe('when the Staff Member has Monday off and works 06:00–14:00 Tuesday to Sunday', () => {
    const tuesdayToSunday = dayShifts(
      ['2026-11-17', '2026-11-18', '2026-11-19', '2026-11-20', '2026-11-21', '2026-11-22'],
      '06',
      '14',
    );

    beforeEach(() => {
      breach = weeklyRestBreach({ weekStart: WEEK_START, shiftsOfOneStaffMember: tuesdayToSunday, timeZone: LONDON });
    });

    it('reports nothing for the 30 hours from Monday 00:00', () => {
      expect(breach).toBeNull();
    });

    describe('when the previous Week’s Sunday Overnight Shift runs to 08:00 on Monday', () => {
      beforeEach(() => {
        breach = weeklyRestBreach({
          weekStart: WEEK_START,
          shiftsOfOneStaffMember: [
            shift('sunday', '2026-11-15T18:00:00.000Z', '2026-11-16T08:00:00.000Z'),
            ...tuesdayToSunday,
          ],
          timeZone: LONDON,
        });
      });

      it('counts rest from when it ends, 22 hours', () => {
        expect(breach).toEqual({ longestRestMinutes: 1320 });
      });
    });
  });

  describe.each([
    {
      change: 'clocks go forward (Week of 23 March 2026)',
      weekStart: '2026-03-23',
      shifts: [
        ...dayShifts(['2026-03-23', '2026-03-24', '2026-03-25', '2026-03-26', '2026-03-27', '2026-03-28'], '09', '17'),
        shift('sunday', '2026-03-29T16:00:00.000Z', '2026-03-29T22:00:00.000Z'),
      ],
      wallClock: 'Saturday 17:00 to Sunday 17:00, 24 hours on the clock',
      expected: { longestRestMinutes: 1380 },
    },
    {
      change: 'clocks go back (Week of 19 October 2026)',
      weekStart: '2026-10-19',
      shifts: [
        shift('saturday', '2026-10-24T08:00:00.000Z', '2026-10-24T17:00:00.000Z'),
        shift('sunday', '2026-10-25T17:00:00.000Z', '2026-10-25T23:00:00.000Z'),
        ...['2026-10-19', '2026-10-20', '2026-10-21', '2026-10-22', '2026-10-23'].map((date) =>
          shift(date, `${date}T08:00:00.000Z`, `${date}T16:00:00.000Z`),
        ),
      ],
      wallClock: 'Saturday 18:00 to Sunday 17:00, 23 hours on the clock',
      expected: null,
    },
  ])('when the $change during the longest rest, $wallClock', ({ weekStart, shifts, expected }) => {
    beforeEach(() => {
      breach = weeklyRestBreach({ weekStart, shiftsOfOneStaffMember: shifts, timeZone: LONDON });
    });

    it('counts the hours that really pass', () => {
      expect(breach).toEqual(expected);
    });
  });
});
