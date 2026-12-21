import type { Shift, ShiftRequest } from '@rota-ready/shared';
import { describe, expect, it } from 'vitest';
import { shiftIsAsRequested } from './shift-is-as-requested';

const SEEN: Shift = {
  id: '6f1b1c2e-8f6a-4a43-9a53-1d5f0c7d3a01',
  version: 1,
  staffMemberId: '0f3a1b3c-2a52-4e2f-8c44-5d1d1f0a9b11',
  startsAt: '2027-01-12T09:00:00.000Z',
  endsAt: '2027-01-12T17:00:00.000Z',
  untilClose: false,
  roleId: '3c2e5a71-9b0f-4c0a-b1de-7a0d4f1e6c22',
  role: 'Bar',
  departmentId: '9d4c7e10-1a6b-4f3e-8b25-2c9e0a5f7d33',
  notes: null,
  response: 'pending',
  declineReason: null,
  started: false,
  changed: false,
  noCloseTime: false,
};

describe('shiftIsAsRequested', () => {
  const request: ShiftRequest = {
    staffMemberId: SEEN.staffMemberId,
    startsAt: SEEN.startsAt,
    endsAt: SEEN.endsAt,
    untilClose: false,
    roleId: SEEN.roleId,
    notes: 'Mine',
  };
  const saved: Shift = { ...SEEN, version: 2, notes: 'Mine' };

  it('is true when the Shift already holds what was sent', () => {
    expect(shiftIsAsRequested(saved, request, undefined)).toBe(true);
  });

  it('is false when the notes differ', () => {
    expect(shiftIsAsRequested({ ...saved, notes: 'Theirs' }, request, undefined)).toBe(false);
  });

  it('is false when the end differs', () => {
    expect(shiftIsAsRequested({ ...saved, endsAt: '2027-01-12T18:00:00.000Z' }, request, undefined)).toBe(false);
  });

  it('is false when the Staff Member differs', () => {
    expect(
      shiftIsAsRequested({ ...saved, staffMemberId: '1b2c3d4e-0000-4000-8000-000000000000' }, request, undefined),
    ).toBe(false);
  });

  it('is true for an until close request when the Shift runs until close from the same start', () => {
    expect(
      shiftIsAsRequested(
        { ...saved, untilClose: true },
        {
          staffMemberId: request.staffMemberId,
          startsAt: request.startsAt,
          untilClose: true,
          roleId: request.roleId,
          notes: 'Mine',
        },
        undefined,
      ),
    ).toBe(true);
  });

  it("is true when no Role was sent and the Shift has the Staff Member's usual Role", () => {
    expect(shiftIsAsRequested(saved, { ...request, roleId: null }, SEEN.roleId)).toBe(true);
  });

  it("is false when no Role was sent and the Shift has another Role than the Staff Member's usual one", () => {
    expect(shiftIsAsRequested(saved, { ...request, roleId: null }, '5e6f7a8b-0000-4000-8000-000000000000')).toBe(false);
  });

  it("is false when no Role was sent and the Staff Member's usual Role is not known", () => {
    expect(shiftIsAsRequested(saved, { ...request, roleId: null }, undefined)).toBe(false);
  });
});
