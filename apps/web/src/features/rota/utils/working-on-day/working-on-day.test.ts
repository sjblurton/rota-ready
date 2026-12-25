import { beforeEach, describe, expect, it } from 'vitest';
import { workingOnDay } from './working-on-day';

type PersonArguments = { name: string; shiftStartsAt?: string; shiftStartsAtAlso?: string };

function person({ name, shiftStartsAt, shiftStartsAtAlso }: PersonArguments) {
  return {
    name,
    shifts: [shiftStartsAt, shiftStartsAtAlso].flatMap((startsAt) =>
      startsAt ? [{ shift: { startsAt }, times: startsAt }] : [],
    ),
  };
}

function names(people: { name: string }[]) {
  return people.map(({ name }) => name);
}

describe('workingOnDay', () => {
  let working: ReturnType<typeof workingOnDay<ReturnType<typeof person>>>;

  beforeEach(() => {
    working = workingOnDay([
      person({ name: 'Late', shiftStartsAt: '2027-01-02T17:00:00.000Z' }),
      person({ name: 'Free' }),
      person({ name: 'Early', shiftStartsAt: '2027-01-02T11:00:00.000Z' }),
    ]);
  });

  it('lists only people with a Shift, by start time', () => {
    expect(names(working)).toEqual(['Early', 'Late']);
  });
});

describe('workingOnDay with a split Shift', () => {
  let working: ReturnType<typeof workingOnDay<ReturnType<typeof person>>>;

  beforeEach(() => {
    working = workingOnDay([
      person({ name: 'Between', shiftStartsAt: '2027-01-02T12:00:00.000Z' }),
      person({
        name: 'Split',
        shiftStartsAt: '2027-01-02T17:00:00.000Z',
        shiftStartsAtAlso: '2027-01-02T09:00:00.000Z',
      }),
    ]);
  });

  it('lists the person once, by their first Shift', () => {
    expect(names(working)).toEqual(['Split', 'Between']);
  });

  it('keeps both of their Shifts, in start order', () => {
    expect(working[0]?.shifts.map(({ times }) => times)).toEqual([
      '2027-01-02T09:00:00.000Z',
      '2027-01-02T17:00:00.000Z',
    ]);
  });
});
