import type { RotaOtherDepartmentShift } from '@rota-ready/shared';
import { beforeEach, describe, expect, it } from 'vitest';
import { hoursByDepartment } from './hours-by-department';

const ana = 'ana';
const bo = 'bo';

function shiftOf(staffMemberId: string, department: string, hours: number): RotaOtherDepartmentShift {
  return {
    staffMemberId,
    department,
    startsAt: '2027-01-04T09:00:00.000Z',
    endsAt: new Date(Date.UTC(2027, 0, 4, 9 + hours)).toISOString(),
    untilClose: false,
  };
}

describe('when two people have Shifts in other Departments', () => {
  let shifts: RotaOtherDepartmentShift[];

  beforeEach(() => {
    shifts = [shiftOf(ana, 'Bar', 4), shiftOf(bo, 'Bar', 8), shiftOf(ana, 'Floor', 3), shiftOf(ana, 'Bar', 6)];
  });

  it('adds up only their own hours, one total for each Department', () => {
    expect(hoursByDepartment(shifts, ana)).toEqual([
      { department: 'Bar', minutes: 600 },
      { department: 'Floor', minutes: 180 },
    ]);
  });
});

describe('when somebody has Shifts in one Department only', () => {
  let shifts: RotaOtherDepartmentShift[];

  beforeEach(() => {
    shifts = [shiftOf(bo, 'Bar', 8)];
  });

  it('gives no hours elsewhere', () => {
    expect(hoursByDepartment(shifts, ana)).toEqual([]);
  });
});
