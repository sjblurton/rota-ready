import { describe, expect, it } from 'vitest';
import {
  endTimeState,
  startTimeState,
  timesToKeep,
  unavailableRanges,
  workingRanges,
  type DayOfStaffMember,
} from './taken-times';
import { untilCloseEndsAt } from '@/features/rota/components/rota-page/rota-grid/until-close-ends-at/until-close-ends-at';

const day: DayOfStaffMember = {
  date: '2026-12-22',
  timeZone: 'Europe/London',
  shifts: [{ startsAt: new Date('2026-12-22T09:00:00Z'), endsAt: new Date('2026-12-22T14:00:00Z') }],
  unavailableTimes: [{ startsAt: '20:00', endsAt: null }],
  nextDayUnavailableTimes: [],
};

describe('start times on a day with a Shift 09:00 to 14:00 and Unavailable from 20:00', () => {
  it.each([
    ['08:45', 'free'],
    ['09:00', 'working'],
    ['13:45', 'working'],
    ['14:00', 'free'],
    ['19:45', 'free'],
    ['20:00', 'unavailable'],
  ])('%s is %s', (time, state) => {
    expect(startTimeState(time, day)).toBe(state);
  });
});

describe('end times', () => {
  it.each([
    ['07:00', '09:00', 'free'],
    ['07:00', '09:15', 'working'],
    ['14:00', '20:00', 'free'],
    ['14:00', '20:15', 'unavailable'],
    ['07:00', '14:00', 'working'],
  ])('start %s, end %s is %s', (startTime, time, state) => {
    expect(endTimeState({ startTime, time, day })).toBe(state);
  });

  it('marks nothing when no start is chosen', () => {
    const lastNight = {
      ...day,
      shifts: [{ startsAt: new Date('2026-12-21T20:00:00Z'), endsAt: new Date('2026-12-22T02:00:00Z') }],
    };
    expect(endTimeState({ startTime: '', time: '01:00', day: lastNight })).toBe('free');
  });
});

describe('the notes', () => {
  it('lists the working and Unavailable ranges', () => {
    expect({ working: workingRanges(day), unavailable: unavailableRanges(day) }).toEqual({
      working: [{ from: '09:00', to: '14:00' }],
      unavailable: [{ from: '20:00', to: '24:00' }],
    });
  });
});

describe('an overnight Shift', () => {
  const tuesdayBefore0600 = {
    ...day,
    shifts: [],
    unavailableTimes: [],
    nextDayUnavailableTimes: [{ startsAt: null, endsAt: '06:00' }],
  };

  it('marks an end time after midnight that falls in the next day’s Unavailable time', () => {
    expect(endTimeState({ startTime: '20:00', time: '02:00', day: tuesdayBefore0600 })).toBe('unavailable');
  });

  it('leaves an end time before midnight free', () => {
    expect(endTimeState({ startTime: '20:00', time: '23:00', day: tuesdayBefore0600 })).toBe('free');
  });
});

describe('on a day the clocks change', () => {
  const unavailableFrom2000 = { ...day, shifts: [], unavailableTimes: [{ startsAt: '20:00', endsAt: null }] };

  it('keeps Unavailable after 20:00 running to the end of a 25-hour day', () => {
    expect(startTimeState('23:15', { ...unavailableFrom2000, date: '2026-10-25' })).toBe('unavailable');
  });

  it('does not run Unavailable after 20:00 into the next day on a 23-hour day', () => {
    const shiftAfterMidnight = {
      startsAt: new Date('2027-03-28T23:30:00Z'),
      endsAt: new Date('2027-03-29T00:00:00Z'),
    };
    expect(workingRanges({ ...day, date: '2027-03-28', shifts: [shiftAfterMidnight] })).toEqual([]);
  });

  it('lists a Shift late on a 25-hour day', () => {
    const lateShift = { startsAt: new Date('2026-10-25T23:15:00Z'), endsAt: new Date('2026-10-25T23:45:00Z') };
    expect(workingRanges({ ...day, date: '2026-10-25', shifts: [lateShift] })).toEqual([
      { from: '23:15', to: '23:45' },
    ]);
  });
});

describe('a Shift from the day before running past midnight', () => {
  it('blocks the early hours', () => {
    const early = {
      ...day,
      shifts: [{ startsAt: new Date('2026-12-21T20:00:00Z'), endsAt: new Date('2026-12-22T02:00:00Z') }],
    };
    expect([startTimeState('01:45', early), startTimeState('02:00', early)]).toEqual(['working', 'free']);
  });
});

describe('a Shift that touches another Shift', () => {
  it('can start where the other ends', () => {
    expect(startTimeState('14:00', day)).toBe('free');
  });

  it('can end where the other starts', () => {
    expect(endTimeState({ startTime: '08:00', time: '09:00', day })).toBe('free');
  });

  it('can fill the gap exactly', () => {
    const twoShifts = {
      ...day,
      shifts: [
        { startsAt: new Date('2026-12-22T09:00:00Z'), endsAt: new Date('2026-12-22T14:00:00Z') },
        { startsAt: new Date('2026-12-22T17:00:00Z'), endsAt: new Date('2026-12-22T22:00:00Z') },
      ],
    };
    expect(endTimeState({ startTime: '14:00', time: '17:00', day: twoShifts })).toBe('free');
  });
});

describe('an Until Close Shift', () => {
  const evening = {
    ...day,
    shifts: [{ startsAt: new Date('2026-12-22T18:00:00Z'), endsAt: new Date('2026-12-22T22:00:00Z') }],
    unavailableTimes: [],
  };
  const closesAt = new Date('2026-12-22T23:00:00Z');

  it('is taken from a Start that runs into another Shift before close', () => {
    expect(startTimeState('14:00', evening, closesAt)).toBe('working');
  });

  it('is free from a Start after the other Shift', () => {
    expect(startTimeState('22:00', evening, closesAt)).toBe('free');
  });
});

describe('a Shift that runs until close, seen from another Shift added the same day', () => {
  const venueClose = {
    timeZone: 'Europe/London',
    closeDownMinutes: 30,
    days: [{ date: '2026-12-22', closedDay: null, closesAt: ['2026-12-22T23:00:00.000Z'] }],
    departmentId: '7c0e1c5a-3d1f-4a43-8d0b-5a1d5b2f9e11',
    departmentNameIfSeveral: null,
  };
  const endsAt = untilCloseEndsAt({ date: '2026-12-22', startTime: '18:00' }, venueClose);
  const eveningUntilClose = {
    ...day,
    shifts: [{ startsAt: new Date('2026-12-22T18:00:00Z'), endsAt: endsAt ?? new Date(0) }],
    unavailableTimes: [],
  };

  it('ends at close plus the close-down time', () => {
    expect(endsAt).toEqual(new Date('2026-12-22T23:30:00.000Z'));
  });

  it.each([
    ['07:00', 'free'],
    ['17:45', 'free'],
    ['18:00', 'free'],
    ['18:15', 'working'],
    ['23:00', 'working'],
    ['23:30', 'working'],
    ['00:00', 'working'],
    ['05:45', 'working'],
  ])('a Shift from 06:00 ending at %s is %s', (time, state) => {
    expect(endTimeState({ startTime: '06:00', time, day: eveningUntilClose })).toBe(state);
  });

  it.each([
    ['23:30', '23:45', 'free'],
    ['23:30', '03:00', 'free'],
    ['23:15', '23:45', 'working'],
  ])('a Shift from %s ending at %s is %s', (startTime, time, state) => {
    expect(endTimeState({ startTime, time, day: eveningUntilClose })).toBe(state);
  });
});

describe('end times from a Start inside Unavailable time', () => {
  const morning = { ...day, shifts: [], unavailableTimes: [{ startsAt: '07:00', endsAt: '10:00' }] };

  it.each([
    ['08:15', 'unavailable'],
    ['10:00', 'unavailable'],
    ['10:15', 'free'],
    ['17:00', 'free'],
  ])('start 08:00, end %s is %s', (time, state) => {
    expect(endTimeState({ startTime: '08:00', time, day: morning })).toBe(state);
  });

  it('marks the next day’s Unavailable time and a Shift running on through it', () => {
    const lateWithTomorrow = {
      ...day,
      shifts: [],
      unavailableTimes: [],
      nextDayUnavailableTimes: [{ startsAt: null, endsAt: '02:00' }],
    };
    expect(
      ['23:45', '00:15', '02:00', '02:15'].map((time) =>
        endTimeState({ startTime: '20:00', time, day: lateWithTomorrow }),
      ),
    ).toEqual(['free', 'unavailable', 'unavailable', 'unavailable']);
  });

  it('still says overlaps when the whole Shift runs into another Shift', () => {
    const withShift = {
      ...morning,
      shifts: [{ startsAt: new Date('2026-12-22T12:00:00Z'), endsAt: new Date('2026-12-22T14:00:00Z') }],
    };
    expect(endTimeState({ startTime: '08:00', time: '13:00', day: withShift })).toBe('working');
  });
});

describe('end times that run through Unavailable time', () => {
  const midday = { ...day, shifts: [], unavailableTimes: [{ startsAt: '10:00', endsAt: '12:00' }] };

  it.each([
    ['06:00', '09:45', 'free'],
    ['06:00', '10:15', 'unavailable'],
    ['06:00', '14:00', 'unavailable'],
    ['12:00', '14:00', 'free'],
    ['11:00', '11:30', 'unavailable'],
    ['11:00', '12:00', 'unavailable'],
    ['11:00', '14:00', 'free'],
  ])('start %s, end %s is %s', (startTime, time, state) => {
    expect(endTimeState({ startTime, time, day: midday })).toBe(state);
  });

  it('marks an end that runs on into the next day’s Unavailable time', () => {
    const tomorrow = {
      ...day,
      shifts: [],
      unavailableTimes: [],
      nextDayUnavailableTimes: [{ startsAt: '01:00', endsAt: '03:00' }],
    };
    expect(
      ['00:45', '01:15', '04:00'].map((time) => endTimeState({ startTime: '20:00', time, day: tomorrow })),
    ).toEqual(['free', 'unavailable', 'unavailable']);
  });
});

describe('a day the Staff Member is Unavailable all day', () => {
  const holiday = { ...day, shifts: [], unavailableTimes: [{ startsAt: null, endsAt: null }] };

  it('marks every Start', () => {
    expect(startTimeState('10:00', holiday)).toBe('unavailable');
  });

  it('leaves the all-day notice to the existing one', () => {
    expect(unavailableRanges(holiday)).toEqual([]);
  });
});

const closesAfter = () => new Date('2026-12-22T23:00:00Z');

describe('which times to keep after a change', () => {
  const times = { untilClose: false, day, closesAfter };

  it('clears the Start and the End when the Start is taken', () => {
    expect(timesToKeep({ ...times, startTime: '09:00', endTime: '17:00' })).toEqual({ startTime: '', endTime: '' });
  });

  it('clears only the End when the End is taken', () => {
    expect(timesToKeep({ ...times, startTime: '07:00', endTime: '18:00' })).toEqual({
      startTime: '07:00',
      endTime: '',
    });
  });

  it('keeps times that are free', () => {
    expect(timesToKeep({ ...times, startTime: '14:00', endTime: '18:00' })).toEqual({
      startTime: '14:00',
      endTime: '18:00',
    });
  });

  it('clears an Until Close Start that runs into another Shift', () => {
    const evening = {
      ...day,
      shifts: [{ startsAt: new Date('2026-12-22T18:00:00Z'), endsAt: new Date('2026-12-22T22:00:00Z') }],
    };
    expect(timesToKeep({ ...times, day: evening, untilClose: true, startTime: '14:00', endTime: '' })).toEqual({
      startTime: '',
      endTime: '',
    });
  });
});

function rangesOf(unavailableTimes: DayOfStaffMember['unavailableTimes']) {
  return unavailableRanges({ ...day, unavailableTimes });
}

describe('the Unavailable ranges of a day', () => {
  it('merges overlapping ranges, so "before 10:00" and "before 12:00" read once', () => {
    expect(
      rangesOf([
        { startsAt: null, endsAt: '10:00' },
        { startsAt: null, endsAt: '12:00' },
      ]),
    ).toEqual([{ from: '00:00', to: '12:00' }]);
  });

  it('merges identical ranges', () => {
    expect(
      rangesOf([
        { startsAt: '20:00', endsAt: null },
        { startsAt: '20:00', endsAt: null },
      ]),
    ).toEqual([{ from: '20:00', to: '24:00' }]);
  });

  it('sorts separate ranges', () => {
    expect(
      rangesOf([
        { startsAt: '20:00', endsAt: null },
        { startsAt: null, endsAt: '10:00' },
      ]),
    ).toEqual([
      { from: '00:00', to: '10:00' },
      { from: '20:00', to: '24:00' },
    ]);
  });
});
