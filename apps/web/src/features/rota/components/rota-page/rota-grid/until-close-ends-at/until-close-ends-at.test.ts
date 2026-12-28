import { beforeEach, describe, expect, it } from 'vitest';
import type { ShiftDepartmentClose } from '@/features/rota/components/rota-page/rota-grid/shift-department-close/shift-department-close';
import { isStartAfterClose, shiftStartsAt, untilCloseEndsAt } from './until-close-ends-at';

const departmentClose: ShiftDepartmentClose = {
  timeZone: 'Europe/London',
  closeDownMinutes: 30,
  days: [{ date: '2026-07-20', closedDay: null, closesAt: ['2026-07-20T21:00:00.000Z'] }],
  departmentId: '7c0e1c5a-3d1f-4a43-8d0b-5a1d5b2f9e11',
  departmentNameIfSeveral: null,
};

describe('shiftStartsAt', () => {
  describe('when the date and start time are complete', () => {
    it('is the start in UTC', () => {
      expect(shiftStartsAt({ date: '2026-07-20', startTime: '09:00' }, 'Europe/London')).toEqual(
        new Date('2026-07-20T08:00:00.000Z'),
      );
    });
  });

  describe('when the start time is not filled in', () => {
    it('is null', () => {
      expect(shiftStartsAt({ date: '2026-07-20', startTime: '' }, 'Europe/London')).toBeNull();
    });
  });

  describe('when the date is not a date', () => {
    it('is null', () => {
      expect(shiftStartsAt({ date: '', startTime: '09:00' }, 'Europe/London')).toBeNull();
    });
  });
});

describe('untilCloseEndsAt', () => {
  let date: string;
  let startTime: string;
  let endsAt: Date | null;

  beforeEach(() => {
    date = '2026-07-20';
    startTime = '17:00';
  });

  function compute() {
    endsAt = untilCloseEndsAt({ date, startTime }, departmentClose);
  }

  describe('when the Shift starts before the venue closes', () => {
    beforeEach(compute);

    it('ends when the closing down is done', () => {
      expect(endsAt).toEqual(new Date('2026-07-20T21:30:00.000Z'));
    });
  });

  describe('when the Shift starts after the venue has closed', () => {
    beforeEach(() => {
      startTime = '23:30';
      compute();
    });

    it('has no end', () => {
      expect(endsAt).toBeNull();
    });
  });

  describe('when the start time is not filled in', () => {
    beforeEach(() => {
      startTime = '';
      compute();
    });

    it('has no end', () => {
      expect(endsAt).toBeNull();
    });
  });
});

describe('isStartAfterClose', () => {
  it.each([
    ['17:00', false],
    ['23:30', true],
    ['', false],
  ])('a start of "%s" is %s', (startTime, expected) => {
    expect(isStartAfterClose({ date: '2026-07-20', startTime }, departmentClose)).toBe(expected);
  });
});
