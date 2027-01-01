import { beforeEach, describe, expect, it } from 'vitest';
import type { DepartmentClose } from './shift-times.js';
import type { ShiftNeed } from './shift-need.js';
import {
  matchShiftNeeds,
  shiftNeedsOn,
  unmetShiftNeeds,
  type MatchedShiftNeed,
  type ShiftNeedOnDate,
} from './shift-need-match.js';

const LONDON = 'Europe/London';
const FRIDAY = 5;
const FRIDAY_DATE = '2026-07-17';
const SATURDAY_DATE = '2026-07-18';
const BAR = '0b6f1c2e-8d4a-4f5b-9c7e-1a2b3c4d5e6f';
const FLOOR = '1c7a2d3f-9e5b-4a6c-8d7f-2b3c4d5e6f70';

const fridayOpenUntil23: DepartmentClose = {
  timeZone: LONDON,
  specialDays: [],
  closeDownMinutes: 30,
  periods: [{ weekday: FRIDAY, opensAt: '12:00', closesAt: '23:00' }],
};

function shiftNeed({
  id,
  startTime,
  endTime,
  headcount = 1,
}: {
  id: string;
  startTime: string | null;
  endTime: string | null;
  headcount?: number;
}): ShiftNeed {
  return { id, weekday: FRIDAY, roleId: BAR, startTime, endTime, headcount };
}

function shift({
  id,
  startsAt,
  endsAt,
  roleId = BAR,
  untilClose = false,
}: {
  id: string;
  startsAt: string;
  endsAt: string;
  roleId?: string;
  untilClose?: boolean;
}) {
  return { id, roleId, startsAt, endsAt, untilClose };
}

function shiftIdsOf(matched: MatchedShiftNeed[]) {
  return matched.map(({ shiftNeed, shiftIds }) => ({ shiftNeedId: shiftNeed.id, shiftIds }));
}

describe('matchShiftNeeds', () => {
  let matched: MatchedShiftNeed[];

  describe('when Friday needs one Bar person from 18:00 to 23:00', () => {
    const evening = shiftNeed({ id: 'evening', startTime: '18:00', endTime: '23:00' });

    describe.each([
      { case: 'at the same times', startsAt: '2026-07-17T17:00:00.000Z', endsAt: '2026-07-17T22:00:00.000Z' },
      { case: 'an hour early', startsAt: '2026-07-17T16:00:00.000Z', endsAt: '2026-07-17T21:00:00.000Z' },
      {
        case: 'an hour late, ending at midnight',
        startsAt: '2026-07-17T18:00:00.000Z',
        endsAt: '2026-07-17T23:00:00.000Z',
      },
    ])('when a Bar Shift runs $case', ({ startsAt, endsAt }) => {
      beforeEach(() => {
        matched = matchShiftNeeds({
          dates: [FRIDAY_DATE],
          shiftNeeds: [evening],
          shifts: [shift({ id: 'a', startsAt, endsAt })],
          departmentClose: fridayOpenUntil23,
        });
      });

      it('counts the Shift towards the Shift Need', () => {
        expect(shiftIdsOf(matched)).toEqual([{ shiftNeedId: 'evening', shiftIds: ['a'] }]);
      });
    });

    describe.each([
      { case: 'starts 75 minutes early', startsAt: '2026-07-17T15:45:00.000Z', endsAt: '2026-07-17T22:00:00.000Z' },
      { case: 'ends 75 minutes early', startsAt: '2026-07-17T17:00:00.000Z', endsAt: '2026-07-17T20:45:00.000Z' },
      {
        case: 'starts on Saturday at the same times',
        startsAt: '2026-07-18T17:00:00.000Z',
        endsAt: '2026-07-18T22:00:00.000Z',
      },
      {
        case: 'is a Floor Shift at the same times',
        startsAt: '2026-07-17T17:00:00.000Z',
        endsAt: '2026-07-17T22:00:00.000Z',
        roleId: FLOOR,
      },
    ])('when the only Shift $case', ({ startsAt, endsAt, roleId = BAR }) => {
      beforeEach(() => {
        matched = matchShiftNeeds({
          dates: [FRIDAY_DATE, SATURDAY_DATE],
          shiftNeeds: [evening],
          shifts: [shift({ id: 'a', startsAt, endsAt, roleId })],
          departmentClose: fridayOpenUntil23,
        });
      });

      it('leaves the Shift Need unfilled', () => {
        expect(shiftIdsOf(matched)).toEqual([{ shiftNeedId: 'evening', shiftIds: [] }]);
      });
    });
  });

  describe('when Friday needs one Bar person from 18:00 until close, which is 23:00 plus 30 minutes', () => {
    const untilClose = shiftNeed({ id: 'until-close', startTime: '18:00', endTime: null });

    describe('when the Shift is Until Close too, ending far from that close', () => {
      beforeEach(() => {
        const farEnd = shift({
          id: 'a',
          startsAt: '2026-07-17T17:00:00.000Z',
          endsAt: '2026-07-18T01:00:00.000Z',
          untilClose: true,
        });
        matched = matchShiftNeeds({
          dates: [FRIDAY_DATE],
          shiftNeeds: [untilClose],
          shifts: [farEnd],
          departmentClose: fridayOpenUntil23,
        });
      });

      it('counts the Shift towards the Shift Need', () => {
        expect(shiftIdsOf(matched)).toEqual([{ shiftNeedId: 'until-close', shiftIds: ['a'] }]);
      });
    });

    describe('when the Shift ends at 00:30, an hour after that close', () => {
      beforeEach(() => {
        const set = shift({ id: 'a', startsAt: '2026-07-17T17:00:00.000Z', endsAt: '2026-07-17T23:30:00.000Z' });
        matched = matchShiftNeeds({
          dates: [FRIDAY_DATE],
          shiftNeeds: [untilClose],
          shifts: [set],
          departmentClose: fridayOpenUntil23,
        });
      });

      it('counts the Shift towards the Shift Need', () => {
        expect(shiftIdsOf(matched)).toEqual([{ shiftNeedId: 'until-close', shiftIds: ['a'] }]);
      });
    });

    describe('when the Shift ends at 22:15, 75 minutes before that close', () => {
      beforeEach(() => {
        const early = shift({ id: 'a', startsAt: '2026-07-17T17:00:00.000Z', endsAt: '2026-07-17T21:15:00.000Z' });
        matched = matchShiftNeeds({
          dates: [FRIDAY_DATE],
          shiftNeeds: [untilClose],
          shifts: [early],
          departmentClose: fridayOpenUntil23,
        });
      });

      it('leaves the Shift Need unfilled', () => {
        expect(shiftIdsOf(matched)).toEqual([{ shiftNeedId: 'until-close', shiftIds: [] }]);
      });
    });
  });

  describe('when Friday has no opening hours and needs one Bar person from 18:00 until close', () => {
    beforeEach(() => {
      const set = shift({ id: 'a', startsAt: '2026-07-17T17:00:00.000Z', endsAt: '2026-07-17T22:00:00.000Z' });
      matched = matchShiftNeeds({
        dates: [FRIDAY_DATE],
        shiftNeeds: [shiftNeed({ id: 'until-close', startTime: '18:00', endTime: null })],
        shifts: [set],
        departmentClose: {
          ...fridayOpenUntil23,
          periods: [],
        },
      });
    });

    it('counts no Shift with a set end towards it', () => {
      expect(shiftIdsOf(matched)).toEqual([{ shiftNeedId: 'until-close', shiftIds: [] }]);
    });
  });

  describe('when two Bar Shift Needs start half an hour apart and one Shift fits both', () => {
    beforeEach(() => {
      matched = matchShiftNeeds({
        dates: [FRIDAY_DATE],
        shiftNeeds: [
          shiftNeed({ id: 'early', startTime: '18:00', endTime: '23:00' }),
          shiftNeed({ id: 'late', startTime: '18:30', endTime: '23:00' }),
        ],
        shifts: [shift({ id: 'a', startsAt: '2026-07-17T17:30:00.000Z', endsAt: '2026-07-17T22:00:00.000Z' })],
        departmentClose: fridayOpenUntil23,
      });
    });

    it('counts the Shift once, towards the closer Shift Need', () => {
      expect(shiftIdsOf(matched)).toEqual([
        { shiftNeedId: 'early', shiftIds: [] },
        { shiftNeedId: 'late', shiftIds: ['a'] },
      ]);
    });
  });

  describe('when a Shift Need for two people has three matching Shifts', () => {
    beforeEach(() => {
      matched = matchShiftNeeds({
        dates: [FRIDAY_DATE],
        shiftNeeds: [shiftNeed({ id: 'evening', startTime: '18:00', endTime: '23:00', headcount: 2 })],
        shifts: [
          shift({ id: 'a', startsAt: '2026-07-17T17:00:00.000Z', endsAt: '2026-07-17T22:00:00.000Z' }),
          shift({ id: 'b', startsAt: '2026-07-17T17:00:00.000Z', endsAt: '2026-07-17T22:00:00.000Z' }),
          shift({ id: 'c', startsAt: '2026-07-17T17:00:00.000Z', endsAt: '2026-07-17T22:00:00.000Z' }),
        ],
        departmentClose: fridayOpenUntil23,
      });
    });

    it('counts only two of them', () => {
      expect(shiftIdsOf(matched)).toEqual([{ shiftNeedId: 'evening', shiftIds: ['a', 'b'] }]);
    });
  });

  describe('when the first Shift is closer to the Shift Need that is the only one the second Shift fits', () => {
    beforeEach(() => {
      matched = matchShiftNeeds({
        dates: [FRIDAY_DATE],
        shiftNeeds: [
          shiftNeed({ id: 'from-17', startTime: '17:00', endTime: '23:00' }),
          shiftNeed({ id: 'from-18:15', startTime: '18:15', endTime: '23:00' }),
        ],
        shifts: [
          shift({ id: 'from-18', startsAt: '2026-07-17T17:00:00.000Z', endsAt: '2026-07-17T22:00:00.000Z' }),
          shift({ id: 'from-19', startsAt: '2026-07-17T18:00:00.000Z', endsAt: '2026-07-17T22:00:00.000Z' }),
        ],
        departmentClose: fridayOpenUntil23,
      });
    });

    it('fills both Shift Needs', () => {
      expect(shiftIdsOf(matched)).toEqual([
        { shiftNeedId: 'from-17', shiftIds: ['from-18'] },
        { shiftNeedId: 'from-18:15', shiftIds: ['from-19'] },
      ]);
    });
  });

  describe('when Friday needs one Bar person from opening, 12:00, to 18:00', () => {
    const fromOpening = shiftNeed({ id: 'from-opening', startTime: null, endTime: '18:00' });

    describe('when a Bar Shift runs 12:30 to 18:00', () => {
      beforeEach(() => {
        const atOpening = shift({ id: 'a', startsAt: '2026-07-17T11:30:00.000Z', endsAt: '2026-07-17T17:00:00.000Z' });
        matched = matchShiftNeeds({
          dates: [FRIDAY_DATE],
          shiftNeeds: [fromOpening],
          shifts: [atOpening],
          departmentClose: fridayOpenUntil23,
        });
      });

      it('counts the Shift towards the Shift Need', () => {
        expect(shiftIdsOf(matched)).toEqual([{ shiftNeedId: 'from-opening', shiftIds: ['a'] }]);
      });
    });

    describe('when the only Bar Shift starts at 14:00', () => {
      beforeEach(() => {
        const late = shift({ id: 'a', startsAt: '2026-07-17T13:00:00.000Z', endsAt: '2026-07-17T17:00:00.000Z' });
        matched = matchShiftNeeds({
          dates: [FRIDAY_DATE],
          shiftNeeds: [fromOpening],
          shifts: [late],
          departmentClose: fridayOpenUntil23,
        });
      });

      it('leaves the Shift Need unfilled', () => {
        expect(shiftIdsOf(matched)).toEqual([{ shiftNeedId: 'from-opening', shiftIds: [] }]);
      });
    });
  });

  describe('when Friday is a closed Special Day', () => {
    beforeEach(() => {
      matched = matchShiftNeeds({
        dates: [FRIDAY_DATE],
        shiftNeeds: [shiftNeed({ id: 'evening', startTime: '18:00', endTime: '23:00' })],
        shifts: [shift({ id: 'a', startsAt: '2026-07-17T17:00:00.000Z', endsAt: '2026-07-17T22:00:00.000Z' })],
        departmentClose: { ...fridayOpenUntil23, specialDays: [{ date: FRIDAY_DATE, periods: [] }] },
      });
    });

    it('has no Shift Needs to fill', () => {
      expect(matched).toEqual([]);
    });
  });

  describe('when Friday is a Special Day open until 01:00 and a Shift ends at 01:30 instead of Until Close', () => {
    beforeEach(() => {
      matched = matchShiftNeeds({
        dates: [FRIDAY_DATE],
        shiftNeeds: [shiftNeed({ id: 'until-close', startTime: '18:00', endTime: null })],
        shifts: [shift({ id: 'a', startsAt: '2026-07-17T17:00:00.000Z', endsAt: '2026-07-18T00:30:00.000Z' })],
        departmentClose: {
          ...fridayOpenUntil23,
          specialDays: [{ date: FRIDAY_DATE, periods: [{ opensAt: '12:00', closesAt: '01:00' }] }],
        },
      });
    });

    it("counts the Shift, matching that day's close", () => {
      expect(shiftIdsOf(matched)).toEqual([{ shiftNeedId: 'until-close', shiftIds: ['a'] }]);
    });
  });
});

describe('shiftNeedsOn for From opening Shift Needs', () => {
  const fromOpening = [
    shiftNeed({ id: 'open-to-18', startTime: null, endTime: '18:00' }),
    shiftNeed({ id: 'open-to-close', startTime: null, endTime: null }),
  ];
  let onDate: ShiftNeedOnDate[];

  function timesOf(shiftNeedsOnDate: ShiftNeedOnDate[]) {
    return shiftNeedsOnDate.map(({ shiftNeed: { id }, startsAt, endsAt }) => ({
      id,
      startsAt: startsAt.toISOString(),
      endsAt: endsAt?.toISOString() ?? null,
    }));
  }

  describe('when Friday opens 12:00 to 23:00', () => {
    beforeEach(() => {
      onDate = shiftNeedsOn(FRIDAY_DATE, fromOpening, fridayOpenUntil23);
    });

    it('starts them at 12:00, open–close ending at the close plus close-down', () => {
      expect(timesOf(onDate)).toEqual([
        { id: 'open-to-18', startsAt: '2026-07-17T11:00:00.000Z', endsAt: '2026-07-17T17:00:00.000Z' },
        { id: 'open-to-close', startsAt: '2026-07-17T11:00:00.000Z', endsAt: '2026-07-17T22:30:00.000Z' },
      ]);
    });
  });

  describe('when Friday is split, opening 18:00 to 23:00 and 11:00 to 15:00', () => {
    beforeEach(() => {
      onDate = shiftNeedsOn(FRIDAY_DATE, fromOpening, {
        ...fridayOpenUntil23,
        periods: [
          { weekday: FRIDAY, opensAt: '18:00', closesAt: '23:00' },
          { weekday: FRIDAY, opensAt: '11:00', closesAt: '15:00' },
        ],
      });
    });

    it('starts them at the first opening, 11:00, open–close ending when that period closes plus close-down', () => {
      expect(timesOf(onDate)).toEqual([
        { id: 'open-to-18', startsAt: '2026-07-17T10:00:00.000Z', endsAt: '2026-07-17T17:00:00.000Z' },
        { id: 'open-to-close', startsAt: '2026-07-17T10:00:00.000Z', endsAt: '2026-07-17T14:30:00.000Z' },
      ]);
    });
  });

  describe('when Friday is a Special Day open 16:00 to 01:00', () => {
    beforeEach(() => {
      onDate = shiftNeedsOn(FRIDAY_DATE, fromOpening, {
        ...fridayOpenUntil23,
        specialDays: [{ date: FRIDAY_DATE, periods: [{ opensAt: '16:00', closesAt: '01:00' }] }],
      });
    });

    it("starts them at that day's opening, 16:00, open–close ending at its close plus close-down", () => {
      expect(timesOf(onDate)).toEqual([
        { id: 'open-to-18', startsAt: '2026-07-17T15:00:00.000Z', endsAt: '2026-07-17T17:00:00.000Z' },
        { id: 'open-to-close', startsAt: '2026-07-17T15:00:00.000Z', endsAt: '2026-07-18T00:30:00.000Z' },
      ]);
    });
  });

  describe('when the Department has no Opening Hours', () => {
    beforeEach(() => {
      onDate = shiftNeedsOn(
        FRIDAY_DATE,
        [...fromOpening, shiftNeed({ id: 'evening', startTime: '18:00', endTime: '23:00' })],
        {
          ...fridayOpenUntil23,
          periods: [],
        },
      );
    });

    it('gives only the Shift Needs with a start time, as there is no opening to start from', () => {
      expect(timesOf(onDate)).toEqual([
        { id: 'evening', startsAt: '2026-07-17T17:00:00.000Z', endsAt: '2026-07-17T22:00:00.000Z' },
      ]);
    });
  });
});

describe('shiftNeedsOn', () => {
  const needs = [
    shiftNeed({ id: 'evening', startTime: '18:00', endTime: '23:00' }),
    shiftNeed({ id: 'until-close', startTime: '18:00', endTime: null }),
  ];
  let onDate: ShiftNeedOnDate[];

  function timesOf(shiftNeedsOnDate: ShiftNeedOnDate[]) {
    return shiftNeedsOnDate.map(({ shiftNeed: { id }, startsAt, endsAt }) => ({
      id,
      startsAt: startsAt.toISOString(),
      endsAt: endsAt?.toISOString() ?? null,
    }));
  }

  describe('when Friday is a usual Friday', () => {
    beforeEach(() => {
      onDate = shiftNeedsOn(FRIDAY_DATE, needs, fridayOpenUntil23);
    });

    it("gives Friday's Shift Needs, Until Close ending at the usual close plus close-down", () => {
      expect(timesOf(onDate)).toEqual([
        { id: 'evening', startsAt: '2026-07-17T17:00:00.000Z', endsAt: '2026-07-17T22:00:00.000Z' },
        { id: 'until-close', startsAt: '2026-07-17T17:00:00.000Z', endsAt: '2026-07-17T22:30:00.000Z' },
      ]);
    });
  });

  describe('when the date is a Saturday', () => {
    beforeEach(() => {
      onDate = shiftNeedsOn(SATURDAY_DATE, needs, fridayOpenUntil23);
    });

    it('gives no Shift Needs', () => {
      expect(onDate).toEqual([]);
    });
  });

  describe('when Friday is a closed Special Day', () => {
    beforeEach(() => {
      onDate = shiftNeedsOn(FRIDAY_DATE, needs, {
        ...fridayOpenUntil23,
        specialDays: [{ date: FRIDAY_DATE, periods: [] }],
      });
    });

    it('gives no Shift Needs', () => {
      expect(onDate).toEqual([]);
    });
  });

  describe('when Friday is a Special Day open until 01:00', () => {
    beforeEach(() => {
      onDate = shiftNeedsOn(FRIDAY_DATE, needs, {
        ...fridayOpenUntil23,
        specialDays: [{ date: FRIDAY_DATE, periods: [{ opensAt: '12:00', closesAt: '01:00' }] }],
      });
    });

    it("still gives Friday's Shift Needs, Until Close ending at that day's close plus close-down", () => {
      expect(timesOf(onDate)).toEqual([
        { id: 'evening', startsAt: '2026-07-17T17:00:00.000Z', endsAt: '2026-07-17T22:00:00.000Z' },
        { id: 'until-close', startsAt: '2026-07-17T17:00:00.000Z', endsAt: '2026-07-18T00:30:00.000Z' },
      ]);
    });
  });
});

describe('unmetShiftNeeds', () => {
  let unmet: ReturnType<typeof unmetShiftNeeds>;

  function shortBy() {
    return unmet.map(({ shiftNeed, date, short }) => ({ shiftNeedId: shiftNeed.id, date, short }));
  }

  describe('when two Shift Needs on a Friday are partly filled', () => {
    beforeEach(() => {
      unmet = unmetShiftNeeds({
        dates: [FRIDAY_DATE, SATURDAY_DATE],
        shiftNeeds: [
          shiftNeed({ id: 'evening', startTime: '18:00', endTime: '23:00', headcount: 3 }),
          shiftNeed({ id: 'lunch', startTime: '12:00', endTime: '15:00' }),
        ],
        shifts: [shift({ id: 'a', startsAt: '2026-07-17T17:00:00.000Z', endsAt: '2026-07-17T22:00:00.000Z' })],
        departmentClose: fridayOpenUntil23,
      });
    });

    it('lists them in start order', () => {
      expect(shortBy().map(({ shiftNeedId }) => shiftNeedId)).toEqual(['lunch', 'evening']);
    });

    it('says how many people short each is', () => {
      expect(shortBy()).toEqual(
        expect.arrayContaining([
          { shiftNeedId: 'lunch', date: FRIDAY_DATE, short: 1 },
          { shiftNeedId: 'evening', date: FRIDAY_DATE, short: 2 },
        ]),
      );
    });
  });

  describe('when every Shift Need is filled', () => {
    beforeEach(() => {
      unmet = unmetShiftNeeds({
        dates: [FRIDAY_DATE],
        shiftNeeds: [shiftNeed({ id: 'evening', startTime: '18:00', endTime: '23:00' })],
        shifts: [shift({ id: 'a', startsAt: '2026-07-17T17:00:00.000Z', endsAt: '2026-07-17T22:00:00.000Z' })],
        departmentClose: fridayOpenUntil23,
      });
    });

    it('lists none', () => {
      expect(unmet).toEqual([]);
    });
  });
});
