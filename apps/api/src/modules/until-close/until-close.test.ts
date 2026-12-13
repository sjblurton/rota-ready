import type { DepartmentClose } from '@rota-ready/shared';
import { beforeEach, describe, expect, it } from 'vitest';
import { untilCloseEnd, untilCloseIssue, type UntilCloseIssue } from './until-close.js';

const MONDAY = 1;
const NOW = new Date('2026-11-10T10:00:00.000Z');
const MONDAY_18_00 = new Date('2026-11-16T18:00:00.000Z');

const BAR: DepartmentClose = {
  timeZone: 'Europe/London',
  periods: [{ weekday: MONDAY, opensAt: '12:00', closesAt: '01:00' }],
  specialDays: [],
  closeDownMinutes: 30,
};

const BAR_CLOSED_ON_MONDAYS: DepartmentClose = { ...BAR, periods: [] };

const BAR_OPEN_FROM_EARLY_TO_LATE: DepartmentClose = {
  ...BAR,
  periods: [{ weekday: MONDAY, opensAt: '01:00', closesAt: '23:30' }],
};

describe('untilCloseEnd', () => {
  describe.each([
    {
      when: 'the Bar closes at 01:00 with 30 minutes of Close-down Time',
      startsAt: MONDAY_18_00,
      close: BAR,
      endsAt: new Date('2026-11-17T01:30:00.000Z'),
    },
    {
      when: 'the Bar is closed on Mondays',
      startsAt: MONDAY_18_00,
      close: BAR_CLOSED_ON_MONDAYS,
      endsAt: null,
    },
    {
      when: 'the Shift starts after the close',
      startsAt: new Date('2026-11-17T01:30:00.000Z'),
      close: BAR,
      endsAt: null,
    },
  ])('when $when', ({ startsAt, close, endsAt }) => {
    let end: Date | null;

    beforeEach(() => {
      end = untilCloseEnd(startsAt, close);
    });

    it(`ends at ${endsAt?.toISOString() ?? 'no close'}`, () => {
      expect(end).toEqual(endsAt);
    });
  });
});

describe('untilCloseIssue', () => {
  describe.each<{
    when: string;
    shift: { untilClose: boolean; startsAt: Date; endsAt: Date };
    close: DepartmentClose;
    issue: UntilCloseIssue | null;
  }>([
    {
      when: 'an Until Close Shift ends at its close',
      shift: { untilClose: true, startsAt: MONDAY_18_00, endsAt: new Date('2026-11-17T01:30:00.000Z') },
      close: BAR,
      issue: null,
    },
    {
      when: 'an Until Close Shift ends before its close',
      shift: { untilClose: true, startsAt: MONDAY_18_00, endsAt: new Date('2026-11-16T22:00:00.000Z') },
      close: BAR,
      issue: 'not_following_close',
    },
    {
      when: 'an Until Close Shift falls on a day its Department is closed',
      shift: { untilClose: true, startsAt: MONDAY_18_00, endsAt: new Date('2026-11-17T00:00:00.000Z') },
      close: BAR_CLOSED_ON_MONDAYS,
      issue: 'no_close',
    },
    {
      when: 'the close would make an Until Close Shift last over 16 hours',
      shift: {
        untilClose: true,
        startsAt: new Date('2026-11-16T01:00:00.000Z'),
        endsAt: new Date('2026-11-16T12:00:00.000Z'),
      },
      close: BAR_OPEN_FROM_EARLY_TO_LATE,
      issue: 'no_close',
    },
    {
      when: 'an Until Close Shift has started',
      shift: {
        untilClose: true,
        startsAt: new Date('2026-11-09T18:00:00.000Z'),
        endsAt: new Date('2026-11-09T22:00:00.000Z'),
      },
      close: BAR,
      issue: null,
    },
    {
      when: 'a fixed Shift ends before the close',
      shift: { untilClose: false, startsAt: MONDAY_18_00, endsAt: new Date('2026-11-16T22:00:00.000Z') },
      close: BAR,
      issue: null,
    },
    {
      when: 'a fixed Shift falls on a day its Department is closed',
      shift: { untilClose: false, startsAt: MONDAY_18_00, endsAt: new Date('2026-11-16T22:00:00.000Z') },
      close: BAR_CLOSED_ON_MONDAYS,
      issue: null,
    },
  ])('when $when', ({ shift, close, issue }) => {
    let found: UntilCloseIssue | null;

    beforeEach(() => {
      found = untilCloseIssue(shift, close, NOW);
    });

    it(`reads as ${issue ?? 'no issue'}`, () => {
      expect(found).toBe(issue);
    });
  });
});
