import { rotaSchema, rotaStatus, shiftResponse, type Rota, type Shift } from '@rota-ready/shared';
import { beforeEach, describe, expect, it } from 'vitest';
import { rotaWithOpenFormsInPlace } from './shift-forms-queries';

const samId = '9b2f7a8e-1c4d-4e65-9f0a-3b6d8c2e4a10';

const opened: Shift = {
  id: '00000000-0000-4000-8000-000000000001',
  version: 1,
  staffMemberId: samId,
  startsAt: '2027-01-05T09:00:00.000Z',
  endsAt: '2027-01-05T17:00:00.000Z',
  untilClose: false,
  roleId: '5d3e9b1a-2c7f-4b88-8e11-4f0a6c9d7b22',
  role: 'Floor',
  departmentId: '7c0e1c5a-3d1f-4a43-8d0b-5a1d5b2f9e11',
  notes: null,
  response: shiftResponse.pending,
  started: false,
  changed: false,
  noCloseTime: false,
};

const form = {
  departmentId: opened.departmentId,
  weekStart: '2027-01-04',
  staffMember: undefined,
  edited: { shift: opened, timeZone: 'Europe/London' },
};

function rotaWith(shift: Shift) {
  return rotaSchema.parse({
    weekStart: form.weekStart,
    status: rotaStatus.draft,
    rows: [{ staffMemberId: samId }],
    shifts: [shift],
    removedShifts: [],
    closedDates: [],
    bankHolidays: [],
    restWarnings: [],
    maximumHoursWarnings: [],
    unavailableWarnings: [],
    unavailable: { dates: [], everyWeek: [] },
    closes: [],
  });
}

describe('when the open Shift has moved to another day', () => {
  let shown: Rota;

  beforeEach(() => {
    const moved = { ...opened, startsAt: '2027-01-06T09:00:00.000Z', endsAt: '2027-01-06T17:00:00.000Z' };
    shown = rotaWithOpenFormsInPlace(rotaWith(moved), [form]);
  });

  it('shows it on the day it was opened', () => {
    expect(shown.shifts).toEqual([opened]);
  });
});
