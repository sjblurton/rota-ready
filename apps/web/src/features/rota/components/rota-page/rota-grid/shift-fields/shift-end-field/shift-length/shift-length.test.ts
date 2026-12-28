import { beforeEach, describe, expect, it } from 'vitest';
import type { ShiftDepartmentClose } from '@/features/rota/components/rota-page/rota-grid/shift-department-close/shift-department-close';
import { endTimeLengthMinutes, untilCloseLengthMinutes } from './shift-length';

function departmentClosingAt(date: string, closesAt: string): ShiftDepartmentClose {
  return {
    timeZone: 'Europe/London',
    closeDownMinutes: 30,
    days: [{ date, closedDay: null, closesAt: [closesAt] }],
    departmentId: '7c0e1c5a-3d1f-4a43-8d0b-5a1d5b2f9e11',
    departmentNameIfSeveral: null,
  };
}

describe('untilCloseLengthMinutes', () => {
  let date: string;
  let startTime: string;
  let closesAt: string;
  let minutes: number | null;

  beforeEach(() => {
    date = '2026-07-20';
    startTime = '17:00';
    closesAt = '2026-07-20T21:00:00.000Z';
  });

  function compute() {
    minutes = untilCloseLengthMinutes({ date, startTime }, departmentClosingAt(date, closesAt));
  }

  describe('when the Department closes that evening', () => {
    beforeEach(compute);

    it('runs to the close plus the Close-down Time', () => {
      expect(minutes).toBe(5 * 60 + 30);
    });
  });

  describe('when the Department closes after midnight', () => {
    beforeEach(() => {
      closesAt = '2026-07-21T00:00:00.000Z';
      compute();
    });

    it('counts the hours on both days', () => {
      expect(minutes).toBe(8 * 60 + 30);
    });
  });

  describe('when the clocks go forward during the Shift', () => {
    beforeEach(() => {
      date = '2027-03-27';
      startTime = '20:00';
      closesAt = '2027-03-28T02:00:00.000Z';
      compute();
    });

    it('counts the hour less that is worked', () => {
      expect(minutes).toBe(6 * 60 + 30);
    });
  });

  describe('when the clocks go back during the Shift', () => {
    beforeEach(() => {
      date = '2026-10-24';
      startTime = '20:00';
      closesAt = '2026-10-25T03:00:00.000Z';
      compute();
    });

    it('counts the extra hour that is worked', () => {
      expect(minutes).toBe(8 * 60 + 30);
    });
  });

  describe('when the Shift starts after the close', () => {
    beforeEach(() => {
      startTime = '23:30';
      compute();
    });

    it('has no length', () => {
      expect(minutes).toBeNull();
    });
  });

  describe('when the start time is not filled in', () => {
    beforeEach(() => {
      startTime = '';
      compute();
    });

    it('has no length', () => {
      expect(minutes).toBeNull();
    });
  });
});

describe('endTimeLengthMinutes', () => {
  let date: string;
  let endTime: string;
  let minutes: number | null;

  beforeEach(() => {
    date = '2026-07-20';
    endTime = '02:00';
  });

  function compute() {
    minutes = endTimeLengthMinutes({ date, startTime: '20:00', endTime }, 'Europe/London');
  }

  describe('when the End time is the next day', () => {
    beforeEach(compute);

    it('counts the hours on both days', () => {
      expect(minutes).toBe(6 * 60);
    });
  });

  describe('when the clocks go forward during the Shift', () => {
    beforeEach(() => {
      date = '2027-03-27';
      endTime = '03:00';
      compute();
    });

    it('counts the hour less that is worked', () => {
      expect(minutes).toBe(6 * 60);
    });
  });

  describe('when the End time is not filled in', () => {
    beforeEach(() => {
      endTime = '';
      compute();
    });

    it('has no length', () => {
      expect(minutes).toBeNull();
    });
  });
});
