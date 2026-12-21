import { beforeEach, describe, expect, it } from 'vitest';
import { createHourlyAlertLimit, type AlertPermission } from './hourly-alert-limit.js';

const START = new Date('2026-12-01T09:00:00Z');
const minutesAfterStart = (minutes: number) => new Date(START.getTime() + minutes * 60_000);

describe('createHourlyAlertLimit', () => {
  let askToAlert: ReturnType<typeof createHourlyAlertLimit>;
  let answers: AlertPermission[];

  beforeEach(() => {
    askToAlert = createHourlyAlertLimit();
  });

  describe('when it is asked seven times in a minute', () => {
    beforeEach(() => {
      answers = Array.from({ length: 7 }, () => askToAlert(START));
    });

    it('allows the first five', () => {
      expect(answers.slice(0, 5).map(({ isAllowed }) => isAllowed)).toEqual([true, true, true, true, true]);
    });

    it('marks only the fifth as the last of the hour', () => {
      expect(answers.slice(0, 5)).toMatchObject([
        { isLastOfTheHour: false },
        { isLastOfTheHour: false },
        { isLastOfTheHour: false },
        { isLastOfTheHour: false },
        { isLastOfTheHour: true },
      ]);
    });

    it('refuses the rest', () => {
      expect(answers.slice(5)).toEqual([{ isAllowed: false }, { isAllowed: false }]);
    });

    it('allows one again once the first has left the hour', () => {
      expect(askToAlert(minutesAfterStart(61))).toMatchObject({ isAllowed: true });
    });

    it('still refuses just inside the hour', () => {
      expect(askToAlert(minutesAfterStart(59))).toEqual({ isAllowed: false });
    });
  });
});
