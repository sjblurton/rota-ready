import { beforeEach, describe, expect, it } from 'vitest';
import { rotaSchema } from './rota.js';

describe('rotaSchema', () => {
  let wasSuccessful: boolean;

  describe('when weekStart is a Tuesday', () => {
    beforeEach(() => {
      wasSuccessful = rotaSchema.safeParse({ weekStart: '2026-11-17', status: 'draft', shifts: [] }).success;
    });

    it('rejects it', () => {
      expect(wasSuccessful).toBe(false);
    });
  });
});
