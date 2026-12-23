import type { Shift } from '@rota-ready/shared';
import { beforeEach, describe, expect, it } from 'vitest';
import { changedShiftFields, onlyTheEndOfAnUntilCloseShiftDiffers, type ChangedShiftField } from './shift-changes';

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

describe('changedShiftFields', () => {
  let now: Shift;
  let fields: ChangedShiftField[];

  beforeEach(() => {
    now = { ...SEEN, version: 2 };
  });

  function compare() {
    fields = changedShiftFields({ seen: SEEN, now });
  }

  describe('when only the version differs', () => {
    beforeEach(compare);

    it('reports no change', () => {
      expect(fields).toEqual([]);
    });
  });

  describe('when the start moved', () => {
    beforeEach(() => {
      now = { ...now, startsAt: '2027-01-12T10:00:00.000Z' };
      compare();
    });

    it('reports the times', () => {
      expect(fields).toEqual(['times']);
    });
  });

  describe('when the end moved', () => {
    beforeEach(() => {
      now = { ...now, endsAt: '2027-01-12T18:00:00.000Z' };
      compare();
    });

    it('reports the times', () => {
      expect(fields).toEqual(['times']);
    });
  });

  describe('when the Shift now runs until close', () => {
    beforeEach(() => {
      now = { ...now, untilClose: true };
      compare();
    });

    it('reports the times', () => {
      expect(fields).toEqual(['times']);
    });
  });

  describe('when the Shift went to another Staff Member', () => {
    beforeEach(() => {
      now = { ...now, staffMemberId: '5b8a2d44-7e1c-4d90-a3f6-0e9c1b2d4a55' };
      compare();
    });

    it('reports the Staff Member', () => {
      expect(fields).toEqual(['staffMember']);
    });
  });

  describe('when the Role changed', () => {
    beforeEach(() => {
      now = { ...now, roleId: '8e7d6c5b-4a39-4281-9f0e-1d2c3b4a5f66', role: 'Kitchen' };
      compare();
    });

    it('reports the Role', () => {
      expect(fields).toEqual(['role']);
    });
  });

  describe('when a note was added', () => {
    beforeEach(() => {
      now = { ...now, notes: 'Cash up' };
      compare();
    });

    it('reports the notes', () => {
      expect(fields).toEqual(['notes']);
    });
  });

  describe('when the notes were an empty string and are now null', () => {
    beforeEach(() => {
      now = { ...now, notes: null };
      fields = changedShiftFields({ seen: { ...SEEN, notes: '' }, now });
    });

    it('reports no change', () => {
      expect(fields).toEqual([]);
    });
  });

  describe('when the Staff Member answered', () => {
    beforeEach(() => {
      now = { ...now, response: 'confirmed', changed: true };
      compare();
    });

    it('reports no change', () => {
      expect(fields).toEqual([]);
    });
  });

  describe('when several things changed', () => {
    beforeEach(() => {
      now = { ...now, endsAt: '2027-01-12T18:00:00.000Z', notes: 'Cash up', roleId: 'x', role: 'Kitchen' };
      compare();
    });

    it('reports each, in the order the dialog shows them', () => {
      expect(fields).toEqual(['times', 'role', 'notes']);
    });
  });
});

describe('onlyTheEndOfAnUntilCloseShiftDiffers', () => {
  const untilClose: Shift = { ...SEEN, untilClose: true };

  it('is true when both run until close and only the end moved', () => {
    expect(
      onlyTheEndOfAnUntilCloseShiftDiffers({
        seen: untilClose,
        now: { ...untilClose, endsAt: '2027-01-12T18:00:00.000Z' },
      }),
    ).toBe(true);
  });

  it('is false when the start moved too', () => {
    expect(
      onlyTheEndOfAnUntilCloseShiftDiffers({
        seen: untilClose,
        now: { ...untilClose, startsAt: '2027-01-12T10:00:00.000Z', endsAt: '2027-01-12T18:00:00.000Z' },
      }),
    ).toBe(false);
  });

  it('is false when the Shift has a fixed end', () => {
    expect(
      onlyTheEndOfAnUntilCloseShiftDiffers({ seen: SEEN, now: { ...SEEN, endsAt: '2027-01-12T18:00:00.000Z' } }),
    ).toBe(false);
  });
});
