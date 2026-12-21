import { describe, expect, it } from 'vitest';
import { endTimeState, startTimeState, unavailableRanges, workingRanges, type DayOfStaffMember } from './taken-times';

const day: DayOfStaffMember = {
  date: '2026-12-22',
  timeZone: 'Europe/London',
  shifts: [{ startsAt: new Date('2026-12-22T09:00:00Z'), endsAt: new Date('2026-12-22T14:00:00Z') }],
  unavailableTimes: [{ startsAt: '20:00', endsAt: null }],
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

  it('blocks only inside the Shift when no start is chosen', () => {
    expect(
      [9, 10, 14].map((hour) => endTimeState({ startTime: '', time: `${String(hour).padStart(2, '0')}:00`, day })),
    ).toEqual(['free', 'working', 'working']);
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
