import { beforeEach, describe, expect, it } from 'vitest';
import { keepAwakePingDelayMs, waitRulesFor, type WaitRules } from './api-wait-rules';

const now = Date.parse('2026-12-08T10:00:00.000Z');
const minutesBefore = (minutes: number) => now - minutes * 60_000;

describe('waitRulesFor', () => {
  let rules: WaitRules;

  describe('when the API sleeps and nothing has answered since the page loaded', () => {
    beforeEach(() => {
      rules = waitRulesFor({ apiSleeps: true, lastAnsweredAt: undefined, now });
    });

    it('says starting up after 5 seconds and gives up after 90', () => {
      expect(rules).toEqual({ startingUpAfterMs: 5_000, giveUpAfterMs: 90_000 });
    });
  });

  describe('when the API sleeps and last answered 14 minutes 59 seconds ago', () => {
    beforeEach(() => {
      rules = waitRulesFor({ apiSleeps: true, lastAnsweredAt: now - 14 * 60_000 - 59_000, now });
    });

    it('never says starting up and gives up after 10 seconds', () => {
      expect(rules).toEqual({ startingUpAfterMs: undefined, giveUpAfterMs: 10_000 });
    });
  });

  describe('when the API sleeps and last answered exactly 15 minutes ago', () => {
    beforeEach(() => {
      rules = waitRulesFor({ apiSleeps: true, lastAnsweredAt: minutesBefore(15), now });
    });

    it('treats it as asleep: starting up after 5 seconds, giving up after 90', () => {
      expect(rules).toEqual({ startingUpAfterMs: 5_000, giveUpAfterMs: 90_000 });
    });
  });

  describe('when the API never sleeps and nothing has answered since the page loaded', () => {
    beforeEach(() => {
      rules = waitRulesFor({ apiSleeps: false, lastAnsweredAt: undefined, now });
    });

    it('never says starting up and gives up after 10 seconds', () => {
      expect(rules).toEqual({ startingUpAfterMs: undefined, giveUpAfterMs: 10_000 });
    });
  });

  describe('when the API never sleeps and last answered an hour ago', () => {
    beforeEach(() => {
      rules = waitRulesFor({ apiSleeps: false, lastAnsweredAt: minutesBefore(60), now });
    });

    it('never says starting up and gives up after 10 seconds', () => {
      expect(rules).toEqual({ startingUpAfterMs: undefined, giveUpAfterMs: 10_000 });
    });
  });
});

describe('keepAwakePingDelayMs', () => {
  let delay: number | undefined;

  describe('when the API sleeps and was last called 4 minutes ago', () => {
    beforeEach(() => {
      delay = keepAwakePingDelayMs({ apiSleeps: true, lastCalledAt: minutesBefore(4), now });
    });

    it('pings in 10 minutes, 14 minutes after that call', () => {
      expect(delay).toBe(10 * 60_000);
    });
  });

  describe('when the API sleeps and was last called 20 minutes ago', () => {
    beforeEach(() => {
      delay = keepAwakePingDelayMs({ apiSleeps: true, lastCalledAt: minutesBefore(20), now });
    });

    it('pings straight away', () => {
      expect(delay).toBe(0);
    });
  });

  describe('when the API sleeps and the page has not called it yet', () => {
    beforeEach(() => {
      delay = keepAwakePingDelayMs({ apiSleeps: true, lastCalledAt: undefined, now });
    });

    it('never pings', () => {
      expect(delay).toBeUndefined();
    });
  });

  describe('when the API never sleeps', () => {
    beforeEach(() => {
      delay = keepAwakePingDelayMs({ apiSleeps: false, lastCalledAt: minutesBefore(20), now });
    });

    it('never pings', () => {
      expect(delay).toBeUndefined();
    });
  });
});
