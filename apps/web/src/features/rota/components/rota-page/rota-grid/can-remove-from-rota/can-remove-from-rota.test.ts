import { beforeEach, describe, expect, it } from 'vitest';
import { canRemoveFromRota } from './can-remove-from-rota';

const SAM = { id: 'sam' };

describe('canRemoveFromRota', () => {
  let removedFromRota: Set<string>;
  let weekEnded: boolean;
  let shifts: { staffMemberId: string; started: boolean }[];
  let result: boolean;

  beforeEach(() => {
    removedFromRota = new Set();
    weekEnded = false;
    shifts = [{ staffMemberId: 'sam', started: false }];
  });

  function compute() {
    result = canRemoveFromRota(SAM, { removedFromRota, weekEnded, shifts });
  }

  describe('when the week is still to come and no Shift has started', () => {
    beforeEach(compute);

    it('can remove them', () => {
      expect(result).toBe(true);
    });
  });

  describe('when they are already removed', () => {
    beforeEach(() => {
      removedFromRota = new Set(['sam']);
      compute();
    });

    it('cannot remove them again', () => {
      expect(result).toBe(false);
    });
  });

  describe('when the week has ended', () => {
    beforeEach(() => {
      weekEnded = true;
      compute();
    });

    it('cannot remove them', () => {
      expect(result).toBe(false);
    });
  });

  describe('when one of their Shifts has started', () => {
    beforeEach(() => {
      shifts = [{ staffMemberId: 'sam', started: true }];
      compute();
    });

    it('cannot remove them', () => {
      expect(result).toBe(false);
    });
  });

  describe("when only someone else's Shift has started", () => {
    beforeEach(() => {
      shifts = [{ staffMemberId: 'jo', started: true }];
      compute();
    });

    it('can remove them', () => {
      expect(result).toBe(true);
    });
  });
});
