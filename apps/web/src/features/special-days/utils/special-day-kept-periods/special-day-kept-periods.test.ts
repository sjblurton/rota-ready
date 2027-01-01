import { departmentHours, type Department, type SpecialDay } from '@rota-ready/shared';
import { beforeEach, describe, expect, it } from 'vitest';
import { specialDayKeptPeriods } from './special-day-kept-periods';

const kitchen = { id: 'kitchen', name: 'Kitchen', closeDownMinutes: 30 };
const bar = { id: 'bar', name: 'Bar', closeDownMinutes: 60 };
const late = [{ opensAt: '12:00', closesAt: '01:00' }];
const early = [{ opensAt: '12:00', closesAt: '20:00' }];

describe('specialDayKeptPeriods', () => {
  let periods: SpecialDay['periods'];
  let choices: SpecialDay['departments'];
  let departments: Department[];
  let kept: SpecialDay['periods'] | null;

  beforeEach(() => {
    periods = late;
    choices = [];
    departments = [kitchen, bar];
  });

  function compute() {
    kept = specialDayKeptPeriods(
      {
        id: 'party',
        date: '2027-01-16',
        note: null,
        periods,
        departments: choices,
        repeatsEveryYear: false,
        followsBankHoliday: null,
      },
      departments,
    );
  }

  describe('when the Venue has no Departments listed', () => {
    beforeEach(() => {
      departments = [];
      compute();
    });

    it("keeps the Special Day's hours", () => {
      expect(kept).toEqual(late);
    });
  });

  describe('when one Department follows the hours for every Department', () => {
    beforeEach(() => {
      choices = [{ departmentId: kitchen.id, hours: departmentHours.closed }];
      compute();
    });

    it("keeps the Special Day's hours", () => {
      expect(kept).toEqual(late);
    });
  });

  describe('when every Department has different own hours', () => {
    beforeEach(() => {
      choices = [
        { departmentId: kitchen.id, hours: departmentHours.open, periods: early },
        { departmentId: bar.id, hours: departmentHours.open, periods: late },
      ];
      compute();
    });

    it('keeps no one set of hours', () => {
      expect(kept).toBeNull();
    });
  });

  describe('when one Department is open and another is closed', () => {
    beforeEach(() => {
      choices = [
        { departmentId: kitchen.id, hours: departmentHours.open, periods: early },
        { departmentId: bar.id, hours: departmentHours.closed },
      ];
      compute();
    });

    it('keeps no one set of hours', () => {
      expect(kept).toBeNull();
    });
  });

  describe('when every Department has the same own hours', () => {
    beforeEach(() => {
      choices = [
        { departmentId: kitchen.id, hours: departmentHours.open, periods: early },
        { departmentId: bar.id, hours: departmentHours.open, periods: early },
      ];
      compute();
    });

    it('keeps those hours', () => {
      expect(kept).toEqual(early);
    });
  });

  describe('when every Department is closed on a Special Day that is otherwise open', () => {
    beforeEach(() => {
      choices = [
        { departmentId: kitchen.id, hours: departmentHours.closed },
        { departmentId: bar.id, hours: departmentHours.closed },
      ];
      compute();
    });

    it('is closed', () => {
      expect(kept).toEqual([]);
    });
  });

  describe('when every Department keeps its usual hours', () => {
    beforeEach(() => {
      choices = [
        { departmentId: kitchen.id, hours: departmentHours.usual },
        { departmentId: bar.id, hours: departmentHours.usual },
      ];
      compute();
    });

    it('keeps no one set of hours', () => {
      expect(kept).toBeNull();
    });
  });
});
