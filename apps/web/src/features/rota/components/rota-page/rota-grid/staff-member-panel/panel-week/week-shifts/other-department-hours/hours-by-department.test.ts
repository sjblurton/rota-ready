import type { RotaOtherDepartmentShift } from '@rota-ready/shared';
import { beforeEach, describe, expect, it } from 'vitest';
import { hoursByDepartment } from './hours-by-department';

const ana = 'ana';
const bo = 'bo';

type ShiftOfArguments = { staffMemberId: string; department: string; hours: number };

function shiftOf({ staffMemberId, department, hours }: ShiftOfArguments): RotaOtherDepartmentShift {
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
    shifts = [
      shiftOf({ staffMemberId: ana, department: 'Bar', hours: 4 }),
      shiftOf({ staffMemberId: bo, department: 'Cellar', hours: 8 }),
      shiftOf({ staffMemberId: bo, department: 'Bar', hours: 8 }),
      shiftOf({ staffMemberId: ana, department: 'Floor', hours: 3 }),
      shiftOf({ staffMemberId: ana, department: 'Bar', hours: 6 }),
    ];
  });

  it("leaves out other people's hours", () => {
    const total = hoursByDepartment(shifts, ana).reduce((sum, { minutes }) => sum + minutes, 0);
    expect(total).toBe(780);
  });

  it('adds up their hours in one Department', () => {
    expect(hoursByDepartment(shifts, ana)).toContainEqual({ department: 'Bar', minutes: 600 });
  });

  it('gives each Department its own total', () => {
    expect(hoursByDepartment(shifts, ana)).toEqual([
      { department: 'Bar', minutes: 600 },
      { department: 'Floor', minutes: 180 },
    ]);
  });
});

describe('when somebody has Shifts in one Department only', () => {
  let shifts: RotaOtherDepartmentShift[];

  beforeEach(() => {
    shifts = [shiftOf({ staffMemberId: bo, department: 'Bar', hours: 8 })];
  });

  it('gives no hours elsewhere', () => {
    expect(hoursByDepartment(shifts, ana)).toEqual([]);
  });
});
