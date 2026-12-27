import { describe, expect, it } from 'vitest';
import { dailyRestWarningsOfTimes } from './daily-rest-warnings-of-times';

const other = {
  id: 'monday',
  staffMemberId: 'sam',
  startsAt: '2027-01-04T15:00:00.000Z',
  endsAt: '2027-01-04T23:00:00.000Z',
  department: null,
  untilClose: false,
};

type ChosenTimes = { startsAt: string; endsAt: string };

function warningsFor({ startsAt, endsAt }: ChosenTimes) {
  const times = { startsAt: new Date(startsAt), endsAt: new Date(endsAt) };
  return dailyRestWarningsOfTimes({ shiftId: 'chosen', times, others: [other] });
}

describe('when the chosen times start soon after another Shift', () => {
  const warnings = warningsFor({ startsAt: '2027-01-05T08:00:00.000Z', endsAt: '2027-01-05T17:00:00.000Z' });

  it('warns of the short rest', () => {
    expect(warnings.map(({ restMinutes }) => restMinutes)).toEqual([540]);
  });
});

describe('when the chosen times overlap another Shift', () => {
  const warnings = warningsFor({ startsAt: '2027-01-04T21:00:00.000Z', endsAt: '2027-01-05T05:00:00.000Z' });

  it('gives no rest warning', () => {
    expect(warnings).toEqual([]);
  });
});
