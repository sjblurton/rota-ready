import { beforeEach, describe, expect, it, vi, type Mock } from 'vitest';
import {
  hourOptions,
  isNextDayTime,
  markOfOption,
  selectedHourOption,
  isPickable,
  markOfHour,
  markOfMinutes,
  minutesToKeep,
  splitTime,
  type MarkOf,
  type TimeMark,
} from './time-box-parts';

const nineToTenThirty: MarkOf = (time) => {
  if (['09:00', '09:15', '09:30', '09:45', '10:00', '10:15'].includes(time)) {
    return 'working';
  }
  return time.startsWith('22:') ? 'unavailable' : 'free';
};

describe('splitTime', () => {
  describe('when no time is chosen', () => {
    it('has no hour and minutes at 00', () => {
      expect(splitTime('')).toEqual({ hour: '', minutes: '00' });
    });
  });

  describe('when a time is chosen', () => {
    it('splits it into hour and minutes', () => {
      expect(splitTime('13:45')).toEqual({ hour: '13', minutes: '45' });
    });
  });
});

describe('markOfHour', () => {
  it.each([
    ['08', 'free'],
    ['09', 'working'],
    ['10', 'free'],
    ['22', 'unavailable'],
  ])('hour %s is %s', (hour, mark) => {
    expect(markOfHour(hour, nineToTenThirty)).toBe(mark);
  });

  it('is free when nothing is marked', () => {
    expect(markOfHour('09', undefined)).toBe('free');
  });
});

describe('markOfMinutes', () => {
  it('marks a quarter inside a part-taken hour', () => {
    expect(
      ['00', '15', '30', '45'].map((minutes) => markOfMinutes({ hour: '10', minutes, markOf: nineToTenThirty })),
    ).toEqual(['working', 'working', 'free', 'free']);
  });
});

describe('markOfMinutes when no hour is chosen', () => {
  let markOf: Mock<MarkOf>;
  let mark: TimeMark;

  beforeEach(() => {
    markOf = vi.fn((): TimeMark => 'working');
    mark = markOfMinutes({ hour: '', minutes: '00', markOf });
  });

  it('marks nothing', () => {
    expect(mark).toBe('free');
  });

  it('asks about no time', () => {
    expect(markOf).not.toHaveBeenCalled();
  });
});

describe('minutesToKeep', () => {
  describe('when the minutes are free in the new hour', () => {
    it('keeps them', () => {
      expect(minutesToKeep({ hour: '10', minutes: '45', markOf: nineToTenThirty })).toBe('45');
    });
  });

  describe('when the minutes are taken in the new hour', () => {
    it('moves to the first free quarter', () => {
      expect(minutesToKeep({ hour: '10', minutes: '00', markOf: nineToTenThirty })).toBe('30');
    });
  });
});

const nineThirtyShiftThenUnavailable: MarkOf = (time) => {
  if (['21:00', '21:15'].includes(time)) {
    return 'working';
  }
  return time.startsWith('21:') ? 'unavailable' : 'free';
};

const noNineOClock: MarkOf = (time) => (time === '09:00' ? 'blocked' : 'free');

const endCase: MarkOf = (time) => {
  if (time === '09:00') {
    return 'blocked';
  }
  return time.startsWith('09:') ? 'unavailable' : 'free';
};

describe('markOfHour with a mix of taken quarters', () => {
  it('is unavailable, and open, when 21:00 to 21:30 is working and the rest is Unavailable', () => {
    expect(markOfHour('21', nineThirtyShiftThenUnavailable)).toBe('unavailable');
    expect(isPickable(markOfHour('21', nineThirtyShiftThenUnavailable))).toBe(true);
  });

  it('is unavailable, and open, for an End hour of blocked and Unavailable quarters', () => {
    expect(markOfHour('09', endCase)).toBe('unavailable');
  });

  it('is working only when every quarter is working or blocked', () => {
    expect(markOfHour('21', (time) => (time === '21:45' ? 'blocked' : 'working'))).toBe('working');
  });

  it('is unavailable when no quarter is free and none are working', () => {
    expect(markOfHour('21', () => 'unavailable')).toBe('unavailable');
  });

  it('stays unmarked while one quarter is free', () => {
    expect(markOfHour('21', (time) => (time === '21:45' ? 'free' : 'working'))).toBe('free');
  });
});

describe('minutesToKeep in an hour with Unavailable quarters', () => {
  it('moves to the first pickable quarter after the Shift, at 30', () => {
    expect(minutesToKeep({ hour: '21', minutes: '00', markOf: nineThirtyShiftThenUnavailable })).toBe('30');
  });

  it('moves to the first Unavailable quarter when none is free', () => {
    expect(minutesToKeep({ hour: '09', minutes: '00', markOf: endCase })).toBe('15');
  });
});

describe('a time that can never be picked', () => {
  it('is not pickable', () => {
    expect(isPickable(markOfMinutes({ hour: '09', minutes: '00', markOf: noNineOClock }))).toBe(false);
  });

  it('moves its minutes on to 15', () => {
    expect(minutesToKeep({ hour: '09', minutes: '00', markOf: noNineOClock })).toBe('15');
  });

  it('disables the hour when every quarter is blocked or working', () => {
    expect(markOfHour('09', noNineOClock)).toBe('free');
  });
});

function values(runsFrom?: string) {
  return hourOptions(runsFrom).map(({ value }) => value);
}

describe('hourOptions', () => {
  it('runs from the Start hour on past midnight when Start is on the hour', () => {
    expect(values('06:00')).toEqual([
      ...Array.from({ length: 18 }, (_, index) => String(index + 6).padStart(2, '0')),
      '00',
      '01',
      '02',
      '03',
      '04',
      '05',
    ]);
  });

  it('offers the Start hour again at the end, as the next day, when Start is not on the hour', () => {
    expect(values('06:45').slice(0, 2)).toEqual(['06', '07']);
    expect(values('06:45').slice(-2)).toEqual(['05', '06+']);
    expect(hourOptions('06:45').at(-1)).toEqual({ value: '06+', hour: '06', nextDay: true });
    expect(hourOptions('06:45')[0]).toEqual({ value: '06', hour: '06', nextDay: false });
  });

  it('runs 00 to 23 with no Start', () => {
    expect(values()).toHaveLength(24);
    expect(values()[0]).toBe('00');
  });

  it('marks the hours after midnight as the next day', () => {
    expect(
      hourOptions('06:00')
        .map(({ nextDay }) => nextDay)
        .filter(Boolean),
    ).toHaveLength(6);
  });
});

describe('isNextDayTime', () => {
  it.each([
    ['05:59', '06:45', true],
    ['06:30', '06:45', true],
    ['06:45', '06:45', false],
    ['07:00', '06:45', false],
    ['00:00', undefined, false],
  ])('%s after Start %s is %s', (time, runsFrom, expected) => {
    expect(isNextDayTime({ time, runsFrom })).toBe(expected);
  });
});

describe('the Start hour offered twice', () => {
  const first = { value: '06', hour: '06', nextDay: false };
  const second = { value: '06+', hour: '06', nextDay: true };

  it('offers only the quarters after Start the first time', () => {
    const marked = markOfOption(first, '06:15', undefined);
    expect(['00', '15', '30', '45'].map((m) => markOfMinutes({ hour: '06', minutes: m, markOf: marked }))).toEqual([
      'blocked',
      'free',
      'free',
      'free',
    ]);
  });

  it('offers only the quarters before Start the second time', () => {
    const marked = markOfOption(second, '06:15', undefined);
    expect(['00', '15', '30', '45'].map((m) => markOfMinutes({ hour: '06', minutes: m, markOf: marked }))).toEqual([
      'free',
      'blocked',
      'blocked',
      'blocked',
    ]);
  });

  it('puts a time before Start, in the Start hour, on the second one', () => {
    expect(selectedHourOption({ time: '06:00', runsFrom: '06:15' })).toBe('06+');
  });

  it('puts a time after Start, in the Start hour, on the first one', () => {
    expect(selectedHourOption({ time: '06:30', runsFrom: '06:15' })).toBe('06');
  });

  it('leaves a later hour as it is', () => {
    expect(selectedHourOption({ time: '09:00', runsFrom: '06:15' })).toBe('09');
  });

  it('leaves an earlier hour, after midnight, as it is', () => {
    expect(selectedHourOption({ time: '05:00', runsFrom: '06:15' })).toBe('05');
  });
});

describe('an hour that overlaps a Shift', () => {
  it('is marked, and not pickable', () => {
    expect(markOfHour('10', () => 'overlaps')).toBe('overlaps');
    expect(isPickable('overlaps')).toBe(false);
  });
});
