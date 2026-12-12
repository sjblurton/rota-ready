import { beforeEach, describe, expect, it } from 'vitest';
import {
  specialDayWithSameNoteNearby,
  type NotedSpecialDay,
  type SameNoteNearby,
  type SpecialDayBeingSaved,
} from './special-day-same-note.js';

const CHRISTMAS_2026: NotedSpecialDay = { id: 'christmas', date: '2026-12-25', note: 'Christmas Day', periods: [] };

describe('specialDayWithSameNoteNearby', () => {
  let found: SameNoteNearby | undefined;

  function find(saved: Partial<SpecialDayBeingSaved>, specialDays: NotedSpecialDay[]) {
    return specialDayWithSameNoteNearby({ id: null, date: '2026-12-26', note: 'Christmas Day', ...saved }, specialDays);
  }

  describe('when Christmas Day 2026 is a one-off Special Day', () => {
    describe('when a day with the same note in other case and spaces is saved the day after', () => {
      beforeEach(() => {
        found = find({ note: '  christmas DAY ' }, [CHRISTMAS_2026]);
      });

      it('finds Christmas Day on its date', () => {
        expect(found).toEqual({ specialDay: CHRISTMAS_2026, date: '2026-12-25' });
      });
    });

    describe.each([
      { date: '2026-11-25', when: '30 days before' },
      { date: '2027-01-24', when: '30 days after' },
    ])('when a day with the same note is saved $when', ({ date }) => {
      beforeEach(() => {
        found = find({ date }, [CHRISTMAS_2026]);
      });

      it('finds Christmas Day', () => {
        expect(found?.specialDay).toBe(CHRISTMAS_2026);
      });
    });

    describe.each([
      { saved: { date: '2026-11-24' }, when: 'the same note 31 days before' },
      { saved: { date: '2027-01-25' }, when: 'the same note 31 days after' },
      { saved: { note: 'Boxing Day' }, when: 'another note the day after' },
      { saved: { note: '  ' }, when: 'no note the day after' },
      { saved: { date: '' }, when: 'the same note and no date yet' },
      { saved: { id: CHRISTMAS_2026.id }, when: 'Christmas Day itself, moved to the day after' },
    ])('when a day with $when is saved', ({ saved }) => {
      beforeEach(() => {
        found = find(saved, [CHRISTMAS_2026]);
      });

      it('finds none', () => {
        expect(found).toBeUndefined();
      });
    });
  });

  describe('when Christmas Day repeats every year from 2020', () => {
    const everyYear: NotedSpecialDay = { ...CHRISTMAS_2026, date: '2020-12-25', repeatsEveryYear: true };

    describe.each([
      { date: '2026-12-27', expected: '2026-12-25' },
      { date: '2027-01-05', expected: '2026-12-25' },
      { date: '2027-12-01', expected: '2027-12-25' },
    ])('when a day with the same note is saved on $date', ({ date, expected }) => {
      beforeEach(() => {
        found = find({ date }, [everyYear]);
      });

      it(`finds it on ${expected}, the Christmas Day near it`, () => {
        expect(found).toEqual({ specialDay: everyYear, date: expected });
      });
    });

    describe('when one year of it is saved on its own date, as for one year only', () => {
      beforeEach(() => {
        found = find({ date: '2027-12-25' }, [everyYear]);
      });

      it('finds none', () => {
        expect(found).toBeUndefined();
      });
    });
  });

  describe('when Christmas Day repeats every year from 2027', () => {
    beforeEach(() => {
      found = find({ date: '2026-12-27' }, [{ ...CHRISTMAS_2026, date: '2027-12-25', repeatsEveryYear: true }]);
    });

    it('finds none in 2026, before it starts', () => {
      expect(found).toBeUndefined();
    });
  });

  describe('when Easter Monday repeats every year on the Bank Holiday', () => {
    const easterMonday: NotedSpecialDay = {
      id: 'easter-monday',
      date: '2026-04-06',
      note: 'Easter Monday',
      periods: [],
      repeatsEveryYear: true,
      followsBankHoliday: { title: 'Easter Monday', dates: ['2026-04-06', '2027-03-29'] },
    };

    beforeEach(() => {
      found = find({ date: '2027-04-01', note: 'Easter Monday' }, [easterMonday]);
    });

    it('finds it on the date the Bank Holiday falls near it', () => {
      expect(found).toEqual({ specialDay: easterMonday, date: '2027-03-29' });
    });
  });

  describe('when two Special Days with the same note are both within 30 days', () => {
    const earlier: NotedSpecialDay = { ...CHRISTMAS_2026, id: 'earlier', date: '2026-12-01' };

    beforeEach(() => {
      found = find({ date: '2026-12-20' }, [earlier, CHRISTMAS_2026]);
    });

    it('finds the nearer one', () => {
      expect(found?.specialDay).toBe(CHRISTMAS_2026);
    });
  });
});
