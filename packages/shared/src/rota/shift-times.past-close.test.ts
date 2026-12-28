import { beforeEach, describe, expect, it } from 'vitest';
import { type WeekCloses, closeRunPastIn } from './shift-times.js';

const weekCloses: WeekCloses = {
  timeZone: 'Europe/London',
  closeDownMinutes: 30,
  days: [
    { date: '2026-07-18', closedDay: null, closesAt: ['2026-07-19T00:00:00.000Z'] },
    { date: '2026-07-19', closedDay: { closedBy: 'specialDay' }, closesAt: ['2026-07-19T00:00:00.000Z'] },
  ],
};

describe('closeRunPastIn', () => {
  let close: Date | null;

  describe('when a Saturday closes at 01:00 the next morning with 30 minutes to close down', () => {
    describe('when the Shift ends at 01:30', () => {
      beforeEach(() => {
        close = closeRunPastIn(
          {
            startsAt: new Date('2026-07-18T17:00:00.000Z'),
            endsAt: new Date('2026-07-19T00:30:00.000Z'),
            untilClose: false,
          },
          weekCloses,
        );
      });

      it('finds nothing', () => {
        expect(close).toBeNull();
      });
    });

    describe('when the Shift ends at 01:31', () => {
      beforeEach(() => {
        close = closeRunPastIn(
          {
            startsAt: new Date('2026-07-18T17:00:00.000Z'),
            endsAt: new Date('2026-07-19T00:31:00.000Z'),
            untilClose: false,
          },
          weekCloses,
        );
      });

      it('gives the 01:00 close it runs past', () => {
        expect(close?.toISOString()).toBe('2026-07-19T00:00:00.000Z');
      });
    });
  });

  describe('when an Until Close Shift keeps an end two hours past a close that moved earlier', () => {
    beforeEach(() => {
      close = closeRunPastIn(
        {
          startsAt: new Date('2026-07-18T17:00:00.000Z'),
          endsAt: new Date('2026-07-19T02:00:00.000Z'),
          untilClose: true,
        },
        weekCloses,
      );
    });

    it('finds nothing, as it finishes when the Department does', () => {
      expect(close).toBeNull();
    });
  });

  describe('when the Shift is on a day the Department is closed', () => {
    beforeEach(() => {
      close = closeRunPastIn(
        {
          startsAt: new Date('2026-07-19T09:00:00.000Z'),
          endsAt: new Date('2026-07-19T17:00:00.000Z'),
          untilClose: false,
        },
        weekCloses,
      );
    });

    it('finds nothing, as the closed day has its own warning', () => {
      expect(close).toBeNull();
    });
  });
});
