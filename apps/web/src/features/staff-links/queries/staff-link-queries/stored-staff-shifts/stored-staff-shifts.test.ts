import { shiftResponse, staffLinkPageSchema } from '@rota-ready/shared';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { storedStaffShifts, storeStaffShifts } from './stored-staff-shifts';

const page = staffLinkPageSchema.parse({
  app: { id: '9b2f7a8e-1c4d-4e65-9f0a-3b6d8c2e4a10', name: 'Red Lion', letters: 'RL' },
  firstName: 'Sam',
  venueName: 'The Red Lion',
  timeZone: 'Europe/London',
  showsDepartments: false,
  shifts: [
    {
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
    },
  ],
  removedShifts: [],
});

const stored = new Map<string, string>();
const phoneStorage = Object.defineProperties(
  { [`rota-ready:staff-app-token:${page.app.id}`]: 'token' },
  {
    getItem: {
      value: (key: string) => stored.get(key) ?? (key.includes('staff-app-token') ? 'token' : null),
    },
    setItem: { value: (key: string, value: string) => stored.set(key, value) },
  },
);

function shiftsReadAt(time: string) {
  return storedStaffShifts('token', new Date(time))?.page.shifts;
}

beforeEach(() => {
  vi.stubGlobal('localStorage', phoneStorage);
  storeStaffShifts({ page, loadedAt: Date.parse('2030-06-01T09:00:00.000Z') });
});

afterEach(() => {
  vi.unstubAllGlobals();
  stored.clear();
});

describe('when the stored Shifts are read before one has started', () => {
  it('lists it as not started', () => {
    expect(shiftsReadAt('2030-06-03T16:00:00.000Z')).toMatchObject([{ started: false }]);
  });
});

describe('when the stored Shifts are read after one has started', () => {
  it('marks it started', () => {
    expect(shiftsReadAt('2030-06-03T18:00:00.000Z')).toMatchObject([{ started: true }]);
  });
});

describe('when the stored Shifts are read after one has ended', () => {
  it('no longer lists it', () => {
    expect(shiftsReadAt('2030-06-03T23:00:00.000Z')).toEqual([]);
  });
});
