import { describe, expect, it } from 'vitest';
import { startTimeChoices } from './start-time-choices';

const times = ['08:45', '09:00', '09:15'];

describe('startTimeChoices', () => {
  describe('when the opening time is one of the times', () => {
    it('puts the placeholder just before it', () => {
      expect(startTimeChoices(times, '09:00')).toEqual(['08:45', '', '09:00', '09:15']);
    });
  });

  describe('when the opening time is not one of the times', () => {
    it('puts the placeholder first', () => {
      expect(startTimeChoices(times, '09:05')).toEqual(['', ...times]);
    });
  });
});
