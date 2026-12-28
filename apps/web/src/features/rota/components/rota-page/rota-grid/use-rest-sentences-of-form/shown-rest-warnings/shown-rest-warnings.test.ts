import { describe, expect, it } from 'vitest';
import { holdsSavedShift, shownRestWarnings } from './shown-rest-warnings';

function shortRest(restMinutes: number) {
  return {
    restMinutes,
    otherShiftComes: 'before' as const,
    otherShift: {
      startsAt: '2027-01-04T15:00:00.000Z',
      endsAt: '2027-01-04T23:00:00.000Z',
      untilClose: false,
      department: null,
    },
  };
}

const savedWarning = [shortRest(600)];
const lastShown = { staffMemberId: 'sam', restWarnings: [shortRest(540)] };
const newAnswer = [shortRest(480)];
const waiting = { shown: lastShown, staffMemberId: 'sam', canBeSaved: true, answer: undefined, saved: null };

describe('when choosing which rest warnings to show', () => {
  it.each([
    { when: 'the new times have an answer', given: { answer: newAnswer }, shows: newAnswer },
    { when: 'the answer says there is enough rest', given: { answer: [] }, shows: [] },
    { when: 'the new times are loading or failed', given: {}, shows: lastShown.restWarnings },
    { when: 'the form holds the saved Shift again', given: { saved: savedWarning }, shows: savedWarning },
    { when: "the form can't be saved", given: { canBeSaved: false }, shows: [] },
    {
      when: "the form can't be saved and holds the saved Shift",
      given: { canBeSaved: false, saved: savedWarning },
      shows: savedWarning,
    },
    { when: 'another Staff Member is chosen', given: { staffMemberId: 'jo' }, shows: [] },
    { when: 'nothing was shown yet', given: { shown: null }, shows: [] },
  ])('shows the right warnings when $when', ({ given, shows }) => {
    expect(shownRestWarnings({ ...waiting, ...given }).restWarnings).toEqual(shows);
  });
});

const savedShift = {
  staffMemberId: 'sam',
  date: '2027-01-05',
  startTime: '09:00',
  endTime: '17:00',
  untilClose: false,
  roleId: 'chef',
};

describe('when asking whether the form still holds the saved Shift', () => {
  it.each([
    { when: 'nothing changed', values: {}, saved: {}, holds: true },
    { when: 'another Staff Member is chosen', values: { staffMemberId: 'jo' }, saved: {}, holds: false },
    { when: 'the day changed', values: { date: '2027-01-06' }, saved: {}, holds: false },
    { when: 'the Start changed', values: { startTime: '10:00' }, saved: {}, holds: false },
    { when: 'the End was cleared', values: { endTime: '' }, saved: {}, holds: false },
    { when: 'the Role changed', values: { roleId: 'porter' }, saved: {}, holds: false },
    { when: 'Until close was ticked', values: { untilClose: true }, saved: {}, holds: false },
    {
      when: 'only the End of an until close Shift differs',
      values: { untilClose: true, endTime: '' },
      saved: { untilClose: true },
      holds: true,
    },
  ])('answers $holds when $when', ({ values, saved, holds }) => {
    expect(holdsSavedShift({ ...savedShift, ...saved, ...values }, { ...savedShift, ...saved })).toBe(holds);
  });
});
