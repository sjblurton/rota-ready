import { describe, expect, it } from 'vitest';
import { reportPictureInput, reportScreenInput } from './tool-inputs.ts';
import { VERDICT } from './report.ts';

const checked = { screen: 1, verdict: VERDICT.clear, purpose: 'Who works here.', next_step: 'Add one.', notes: 'None' };

describe.each(['purpose', 'next_step', 'notes'])('when a checked screen is reported without its %s', (field) => {
  it('is refused', () => {
    expect(reportScreenInput.safeParse({ ...checked, [field]: undefined }).success).toBe(false);
  });
});

describe('when a screen that was not checked is reported with notes alone', () => {
  it('is taken', () => {
    const report = { screen: 1, verdict: VERDICT.notChecked, notes: 'I could not sign in.' };

    expect(reportScreenInput.safeParse(report).success).toBe(true);
  });
});

describe('when an answer holds a file name', () => {
  it('is refused', () => {
    expect(reportScreenInput.safeParse({ ...checked, purpose: 'See staff-list.tsx' }).success).toBe(false);
  });
});

describe('when a picture match is sent as a word', () => {
  it('is refused', () => {
    expect(reportPictureInput.safeParse({ picture: 1, matches: 'true', shows: 'A ring.' }).success).toBe(false);
  });
});
