import { describe, expect, it } from 'vitest';
import { i18n } from '@/i18n/i18n';
import type { MarkOf } from '../time-box-parts/time-box-parts';
import { timeAfterHourChange, timeAfterHourTyped, timeAfterMinutesChange, timeBoxChoices } from './time-box-choices';

const t = i18n.t;

const halfPastTwelve: MarkOf = (time) => (time === '12:30' ? 'working' : 'free');

const eightToNine: MarkOf = (time) => (time.startsWith('08:') ? 'working' : 'free');

function labelsOf(choices: { value: string; label: string; disabled: boolean }[]) {
  return Object.fromEntries(choices.map((choice) => [choice.value, choice.label]));
}

describe('timeBoxChoices', () => {
  describe('when no time is chosen', () => {
    const { hour, minutes } = timeBoxChoices({ t, time: '', runsFrom: undefined, markOf: undefined });

    it('selects the empty hour, and offers it first', () => {
      expect(hour.value).toBe('');
      expect(hour.choices[0]).toEqual({ value: '', label: '--', disabled: false });
      expect(hour.choices).toHaveLength(25);
    });

    it('disables the minutes at 00', () => {
      expect(minutes.disabled).toBe(true);
      expect(minutes.value).toBe('00');
    });
  });

  describe('when an hour is taken by another Shift', () => {
    const { hour } = timeBoxChoices({ t, time: '10:00', runsFrom: undefined, markOf: eightToNine });

    it('labels it working and disables it', () => {
      expect(hour.choices.find((choice) => choice.value === '08')).toEqual({
        value: '08',
        label: '08 · working',
        disabled: true,
      });
    });

    it('leaves the chosen hour as it is', () => {
      expect(labelsOf(hour.choices)['10']).toBe('10');
      expect(hour.value).toBe('10');
    });
  });

  describe('when the time runs from a Start', () => {
    const { hour } = timeBoxChoices({ t, time: '', runsFrom: '22:00', markOf: undefined });

    it('labels the hours after midnight as the next day', () => {
      expect(labelsOf(hour.choices)['01']).toBe('01 · next day');
      expect(labelsOf(hour.choices)['23']).toBe('23');
    });
  });
});

describe('timeAfterHourChange', () => {
  it('clears the time when no hour is picked', () => {
    expect(timeAfterHourChange({ time: '10:30', runsFrom: undefined, markOf: undefined, value: '' })).toBe('');
  });

  it('keeps the minutes when they are free in the new hour', () => {
    expect(timeAfterHourChange({ time: '10:30', runsFrom: undefined, markOf: undefined, value: '12' })).toBe('12:30');
  });

  it('moves to a free quarter when the minutes are taken in the new hour', () => {
    expect(timeAfterHourChange({ time: '10:30', runsFrom: undefined, markOf: halfPastTwelve, value: '12' })).toBe(
      '12:00',
    );
  });
});

describe('timeAfterMinutesChange', () => {
  it('keeps the hour', () => {
    expect(timeAfterMinutesChange({ time: '10:30', minutes: '45' })).toBe('10:45');
  });
});

const startsAtTen: MarkOf = (time) => (time === '10:00' ? 'blocked' : 'free');

type TypedArguments = { hour: string; time: string; markOf?: MarkOf };

function typed({ hour, time, markOf }: TypedArguments) {
  const picked = { time, runsFrom: undefined, markOf };
  return timeAfterHourTyped({ ...picked, hour, choices: timeBoxChoices({ ...picked, t }).hour.choices });
}

describe('timeAfterHourTyped', () => {
  it('keeps the minutes of the time it was typed over', () => {
    expect(typed({ hour: '17', time: '12:30' })).toBe('17:30');
  });

  it('moves off minutes that cannot be picked in the typed hour', () => {
    expect(typed({ hour: '10', time: '12:00', markOf: startsAtTen })).toBe('10:15');
  });

  it('gives nothing for an hour that another Shift fills', () => {
    expect(typed({ hour: '08', time: '12:00', markOf: eightToNine })).toBeNull();
  });

  it('gives nothing for an hour the box does not have', () => {
    expect(typed({ hour: '30', time: '12:00' })).toBeNull();
  });
});
