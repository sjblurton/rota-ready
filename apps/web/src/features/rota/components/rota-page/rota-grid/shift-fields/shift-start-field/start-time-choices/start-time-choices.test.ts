import { describe, expect, it } from 'vitest';
import { startTimeChoices } from './start-time-choices';

const times = ['08:45', '09:00', '09:15'];

describe('startTimeChoices', () => {
  describe('when the opening time is one of the times', () => {
    it('puts the times before it ahead of the placeholder and the rest after', () => {
      expect(startTimeChoices(times, '09:00')).toEqual({ before: ['08:45'], after: ['09:00', '09:15'] });
    });
  });

  describe('when the opening time is not one of the times', () => {
    it('keeps every time after the placeholder', () => {
      expect(startTimeChoices(times, '09:05')).toEqual({ before: [], after: times });
    });
  });
});
