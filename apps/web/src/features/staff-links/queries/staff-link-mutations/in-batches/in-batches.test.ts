import { beforeEach, describe, expect, it } from 'vitest';
import { MAX_SHIFTS_CONFIRMED_AT_ONCE } from '@rota-ready/shared';
import { inBatches } from './in-batches';

describe('inBatches', () => {
  let batches: number[][];

  describe('when 112 Shifts are split for the most the API takes at once', () => {
    beforeEach(() => {
      batches = inBatches(
        Array.from({ length: 112 }, (_, index) => index),
        MAX_SHIFTS_CONFIRMED_AT_ONCE,
      );
    });

    it('makes two batches of 100 and 12, in order', () => {
      expect(batches.map((batch) => batch.length)).toEqual([100, 12]);
    });

    it('keeps every Shift once, in order', () => {
      expect(batches.flat()).toEqual(Array.from({ length: 112 }, (_, index) => index));
    });
  });

  describe('when exactly 100 Shifts are split', () => {
    beforeEach(() => {
      batches = inBatches(
        Array.from({ length: 100 }, (_, index) => index),
        MAX_SHIFTS_CONFIRMED_AT_ONCE,
      );
    });

    it('makes one batch', () => {
      expect(batches).toHaveLength(1);
    });
  });
});
