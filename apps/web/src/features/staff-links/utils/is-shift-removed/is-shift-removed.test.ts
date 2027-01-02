import { shiftResponse, staffLinkPageSchema, type StaffLinkShift } from '@rota-ready/shared';
import { describe, expect, it } from 'vitest';
import { isShiftRemoved } from './is-shift-removed';

const shift: StaffLinkShift = {
  id: '00000000-0000-4000-8000-000000000001',
  startsAt: '2030-06-03T17:00:00.000Z',
  endsAt: '2030-06-03T22:00:00.000Z',
  untilClose: false,
  role: 'Floor',
  departmentId: '7c0e1c5a-3d1f-4a43-8d0b-5a1d5b2f9e11',
  department: 'Floor',
  notes: null,
  response: shiftResponse.pending,
  previous: null,
  changed: false,
  started: false,
};

function pageWith(...shifts: StaffLinkShift[]) {
  return staffLinkPageSchema.parse({
    app: { id: '9b2f7a8e-1c4d-4e65-9f0a-3b6d8c2e4a10', name: 'Red Lion', letters: 'RL' },
    firstName: 'Sam',
    venueName: 'The Red Lion',
    timeZone: 'Europe/London',
    showsDepartments: false,
    today: '2030-06-03',
    wholeRota: null,
    shifts,
    removedShifts: [],
  });
}

const otherShift: StaffLinkShift = { ...shift, id: '00000000-0000-4000-8000-000000000002' };

const duringTheShift = Date.parse('2030-06-03T18:00:00.000Z');
const afterTheShift = Date.parse('2030-06-03T23:00:00.000Z');

describe('when a Shift is no longer on the page before it would have ended', () => {
  it('has been removed, even once it would have started', () => {
    expect(isShiftRemoved({ page: pageWith(otherShift), shift, fetchedAt: duringTheShift })).toBe(true);
  });
});

describe('when a Shift is no longer on the page after it would have ended', () => {
  it('has not been removed', () => {
    expect(isShiftRemoved({ page: pageWith(), shift, fetchedAt: afterTheShift })).toBe(false);
  });
});

describe('when a Shift is still on the page', () => {
  it('has not been removed', () => {
    expect(isShiftRemoved({ page: pageWith(otherShift, shift), shift, fetchedAt: duringTheShift })).toBe(false);
  });
});
