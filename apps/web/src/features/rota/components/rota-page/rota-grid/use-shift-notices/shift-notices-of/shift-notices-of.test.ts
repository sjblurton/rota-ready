import type { UnavailableClash } from '@rota-ready/shared';
import { beforeEach, describe, expect, it } from 'vitest';
import type { ShiftDepartmentClose } from '@/features/rota/components/rota-page/rota-grid/shift-department-close/shift-department-close';
import { shiftNoticesOf, type ShiftNotice } from './shift-notices-of';

const LONDON = 'Europe/London';
const CLASH: UnavailableClash = { date: '2026-07-20', allDay: true, times: [] };

function departmentCloseWith(
  closedDay: ShiftDepartmentClose['days'][number]['closedDay'],
  departmentNameIfSeveral: string | null = null,
): ShiftDepartmentClose {
  return {
    timeZone: LONDON,
    closeDownMinutes: 30,
    days: [{ date: '2026-07-20', closedDay, closesAt: [] }],
    departmentId: '7c0e1c5a-3d1f-4a43-8d0b-5a1d5b2f9e11',
    departmentNameIfSeveral,
  };
}

describe('shiftNoticesOf', () => {
  let notices: ShiftNotice[];
  let departmentClose: ShiftDepartmentClose;
  let date: string;
  let startTime: string;
  let staffMemberName: string | undefined;
  let unavailableClashes: UnavailableClash[];
  let openedAt: Date;

  beforeEach(() => {
    departmentClose = departmentCloseWith(null);
    date = '2026-07-20';
    startTime = '09:00';
    staffMemberName = 'Sam';
    unavailableClashes = [];
    openedAt = new Date('2026-07-15T12:00:00.000Z');
  });

  function compute() {
    notices = shiftNoticesOf({ date, startTime, departmentClose, openedAt, staffMemberName, unavailableClashes });
  }

  describe('when nothing is wrong with the Shift', () => {
    beforeEach(compute);

    it('has no notices', () => {
      expect(notices).toEqual([]);
    });
  });

  describe('when the venue is closed that weekday in its usual week', () => {
    beforeEach(() => {
      departmentClose = departmentCloseWith({ closedBy: 'usualWeek', weekday: 1 });
      compute();
    });

    it('says the usual week is closed that weekday', () => {
      expect(notices).toEqual([{ kind: 'closedUsualWeek', weekday: 1, department: null }]);
    });
  });

  describe('when the venue has several departments and the usual week is closed', () => {
    beforeEach(() => {
      departmentClose = departmentCloseWith({ closedBy: 'usualWeek', weekday: 1 }, 'Kitchen');
      compute();
    });

    it('names the department', () => {
      expect(notices).toEqual([{ kind: 'closedUsualWeek', weekday: 1, department: 'Kitchen' }]);
    });
  });

  describe('when the day is a closed special day', () => {
    beforeEach(() => {
      departmentClose = departmentCloseWith({ closedBy: 'specialDay' });
      compute();
    });

    it('says the special day is closed', () => {
      expect(notices).toEqual([{ kind: 'closedSpecialDay' }]);
    });
  });

  describe('when the date is not a date yet', () => {
    beforeEach(() => {
      date = '';
      departmentClose = departmentCloseWith({ closedBy: 'specialDay' });
      compute();
    });

    it('has no notices', () => {
      expect(notices).toEqual([]);
    });
  });

  describe('when the Shift started before the form was opened', () => {
    beforeEach(() => {
      date = '2026-07-15';
      startTime = '10:00';
      compute();
    });

    it('says it has started', () => {
      expect(notices).toEqual([{ kind: 'started' }]);
    });
  });

  describe('when the Shift starts after the form was opened', () => {
    beforeEach(() => {
      date = '2026-07-15';
      startTime = '14:00';
      compute();
    });

    it('has no notices', () => {
      expect(notices).toEqual([]);
    });
  });

  describe('when the Staff Member is unavailable', () => {
    beforeEach(() => {
      unavailableClashes = [CLASH];
      compute();
    });

    it('names them with the clashes', () => {
      expect(notices).toEqual([{ kind: 'unavailable', name: 'Sam', clashes: [CLASH] }]);
    });
  });

  describe('when no Staff Member is chosen yet', () => {
    beforeEach(() => {
      staffMemberName = undefined;
      unavailableClashes = [CLASH];
      compute();
    });

    it('has no notices', () => {
      expect(notices).toEqual([]);
    });
  });

  describe('when the day is closed, the Shift started and the Staff Member is unavailable', () => {
    beforeEach(() => {
      departmentClose = departmentCloseWith({ closedBy: 'specialDay' });
      openedAt = new Date('2026-07-20T12:00:00.000Z');
      unavailableClashes = [CLASH];
      compute();
    });

    it('lists them closed first, then started, then unavailable', () => {
      expect(notices.map(({ kind }) => kind)).toEqual(['closedSpecialDay', 'started', 'unavailable']);
    });
  });
});
