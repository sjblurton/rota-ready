import { beforeEach, describe, expect, it } from 'vitest';
import { canRemoveFromRota } from './can-remove-from-rota';

const SAM = { id: 'sam' };

describe('canRemoveFromRota', () => {
  let removedFromRota: Set<string>;
  let hasWeekEnded: boolean;
  let shifts: { staffMemberId: string; started: boolean }[];
  let canRemove: boolean;

  beforeEach(() => {
    removedFromRota = new Set();
    hasWeekEnded = false;
    shifts = [{ staffMemberId: 'sam', started: false }];
  });

  function compute() {
    canRemove = canRemoveFromRota(SAM, { removedFromRota, weekEnded: hasWeekEnded, shifts });
  }

  describe('when the week is still to come and no Shift has started', () => {
    beforeEach(compute);

    it('can remove them', () => {
      expect(canRemove).toBe(true);
    });
  });

  describe('when they are already removed', () => {
    beforeEach(() => {
      removedFromRota = new Set(['sam']);
      compute();
    });

    it('cannot remove them again', () => {
      expect(canRemove).toBe(false);
    });
  });

  describe('when the week has ended', () => {
    beforeEach(() => {
      hasWeekEnded = true;
      compute();
    });

    it('cannot remove them', () => {
      expect(canRemove).toBe(false);
    });
  });

  describe('when one of their Shifts has started', () => {
    beforeEach(() => {
      shifts = [{ staffMemberId: 'sam', started: true }];
      compute();
    });

    it('cannot remove them', () => {
      expect(canRemove).toBe(false);
    });
  });

  describe("when only someone else's Shift has started", () => {
    beforeEach(() => {
      shifts = [{ staffMemberId: 'jo', started: true }];
      compute();
    });

    it('can remove them', () => {
      expect(canRemove).toBe(true);
    });
  });
});
