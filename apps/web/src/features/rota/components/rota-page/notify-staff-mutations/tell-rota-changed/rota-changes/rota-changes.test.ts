import type { Shift } from '@rota-ready/shared';
import { beforeEach, describe, expect, it } from 'vitest';
import { rotaChanges, type RotaChange } from './rota-changes';

const MONDAY: Shift = {
  id: '6f1b1c2e-8f6a-4a43-9a53-1d5f0c7d3a01',
  version: 1,
  staffMemberId: '0f3a1b3c-2a52-4e2f-8c44-5d1d1f0a9b11',
  startsAt: '2027-01-11T09:00:00.000Z',
  endsAt: '2027-01-11T17:00:00.000Z',
  untilClose: false,
  roleId: '3c2e5a71-9b0f-4c0a-b1de-7a0d4f1e6c22',
  role: 'Bar',
  departmentId: '9d4c7e10-1a6b-4f3e-8b25-2c9e0a5f7d33',
  notes: null,
  response: 'pending',
  started: false,
  changed: false,
  noCloseTime: false,
};

const TUESDAY: Shift = {
  ...MONDAY,
  id: '6f1b1c2e-8f6a-4a43-9a53-1d5f0c7d3a02',
  startsAt: '2027-01-12T09:00:00.000Z',
  endsAt: '2027-01-12T17:00:00.000Z',
};

describe('rotaChanges', () => {
  let changes: RotaChange[];

  describe('when every Shift has the version that was seen', () => {
    beforeEach(() => {
      changes = rotaChanges({ seen: [MONDAY, TUESDAY], now: [MONDAY, { ...TUESDAY, response: 'confirmed' }] });
    });

    it('lists nothing', () => {
      expect(changes).toEqual([]);
    });
  });

  describe('when a Shift was added', () => {
    beforeEach(() => {
      changes = rotaChanges({ seen: [MONDAY], now: [MONDAY, TUESDAY] });
    });

    it('lists it as added', () => {
      expect(changes).toEqual([{ kind: 'added', now: TUESDAY }]);
    });
  });

  describe('when a Shift was deleted', () => {
    beforeEach(() => {
      changes = rotaChanges({ seen: [MONDAY, TUESDAY], now: [TUESDAY] });
    });

    it('lists it as deleted', () => {
      expect(changes).toEqual([{ kind: 'deleted', seen: MONDAY }]);
    });
  });

  describe("when a Shift's version went up", () => {
    beforeEach(() => {
      changes = rotaChanges({ seen: [MONDAY], now: [{ ...MONDAY, version: 2, notes: 'Keys' }] });
    });

    it('lists it as changed, with both', () => {
      expect(changes).toEqual([{ kind: 'changed', seen: MONDAY, now: { ...MONDAY, version: 2, notes: 'Keys' } }]);
    });
  });

  describe('when a later Shift was added and an earlier one deleted', () => {
    beforeEach(() => {
      changes = rotaChanges({ seen: [MONDAY], now: [TUESDAY] });
    });

    it('lists them by when they start', () => {
      expect(changes.map(({ kind }) => kind)).toEqual(['deleted', 'added']);
    });
  });
});
