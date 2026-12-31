import { beforeEach, describe, expect, it } from 'vitest';
import { z } from 'zod';
import * as inputs from './tool-inputs.ts';
import { reportCriterionInput, reportPictureInput, reportProblemInput, reportScreenInput } from './tool-inputs.ts';
import { RESULT, SCREEN_SIZE, SEVERITY, VERDICT, WHY } from './report.ts';

const checked = { screen: 1, verdict: VERDICT.clear, purpose: 'Who works here.', next_step: 'Add one.', notes: 'None' };

const problem = {
  screen: 1,
  size: SCREEN_SIZE.computer,
  why: WHY.easeOfUse,
  moves: false,
  sentence: 'On a computer, long dates are cut off.',
  picture: 1,
  steps: ['Press Staff.', 'The dates end in dots.'],
};

describe.each(['purpose', 'next_step', 'notes'])('when a checked screen is reported without its %s', (field) => {
  let isTaken: boolean;

  beforeEach(() => {
    isTaken = reportScreenInput.safeParse({ ...checked, [field]: undefined }).success;
  });

  it('is refused', () => {
    expect(isTaken).toBe(false);
  });
});

describe('when a screen that was not checked is reported with notes alone', () => {
  let isTaken: boolean;

  beforeEach(() => {
    const report = { screen: 1, verdict: VERDICT.notChecked, notes: 'I could not sign in.' };
    isTaken = reportScreenInput.safeParse(report).success;
  });

  it('is taken', () => {
    expect(isTaken).toBe(true);
  });
});

describe.each(['purpose', 'next_step', 'notes'])('when the %s of a screen holds a file name', (field) => {
  let isTaken: boolean;

  beforeEach(() => {
    isTaken = reportScreenInput.safeParse({ ...checked, [field]: 'See staff-list.tsx' }).success;
  });

  it('is refused', () => {
    expect(isTaken).toBe(false);
  });
});

describe.each([
  ['no steps', { steps: undefined }],
  ['an empty list of steps', { steps: [] }],
  ['no picture', { picture: undefined }],
  ['a paragraph for a sentence', { sentence: 'It is cut off. '.repeat(20) }],
])('when a problem is sent with %s', (_what, change) => {
  let isTaken: boolean;

  beforeEach(() => {
    isTaken = reportProblemInput.safeParse({ ...problem, ...change }).success;
  });

  it('is refused', () => {
    expect(isTaken).toBe(false);
  });
});

describe('when a problem has all it needs', () => {
  let isTaken: boolean;

  beforeEach(() => {
    isTaken = reportProblemInput.safeParse(problem).success;
  });

  it('is taken', () => {
    expect(isTaken).toBe(true);
  });
});

describe.each([
  ['a match sent as a word', { matches: 'true' }],
  ['a mismatch with no steps', { matches: false, sentence: 'The ring is wrong.', size: SCREEN_SIZE.computer }],
])('when a picture is reported with %s', (_what, change) => {
  let isTaken: boolean;

  beforeEach(() => {
    isTaken = reportPictureInput.safeParse({ picture: 1, shows: 'A ring.', ...change }).success;
  });

  it('is refused', () => {
    expect(isTaken).toBe(false);
  });
});

describe.each([
  { why: WHY.lostData, severity: SEVERITY.worthFixing },
  { why: WHY.broken, severity: SEVERITY.worthFixing },
  { why: WHY.shownTooMuch, severity: SEVERITY.worthFixing },
  { why: WHY.missedTicket, severity: SEVERITY.worthFixing },
  { why: WHY.neededHelp, severity: SEVERITY.worthFixing },
  { why: WHY.easeOfUse, severity: SEVERITY.small },
])('when a problem is there because of $why', ({ why, severity }) => {
  let marked: string;

  beforeEach(() => {
    marked = reportProblemInput.parse({ ...problem, why }).severity;
  });

  it(`is marked ${severity}`, () => {
    expect(marked).toBe(severity);
  });
});

describe('when a problem is sent with its own severity in place of a reason', () => {
  let isTaken: boolean;

  beforeEach(() => {
    isTaken = reportProblemInput.safeParse({ ...problem, why: undefined, severity: SEVERITY.worthFixing }).success;
  });

  it('is refused', () => {
    expect(isTaken).toBe(false);
  });
});

describe('when what was seen of a point holds a file name', () => {
  let isTaken: boolean;

  beforeEach(() => {
    const report = { criterion: 1, result: RESULT.met, saw: 'See staff-list.tsx' };
    isTaken = reportCriterionInput.safeParse(report).success;
  });

  it('is refused', () => {
    expect(isTaken).toBe(false);
  });
});

describe.each(Object.entries(inputs))('when the reviewer is told what %s takes', (_name, input) => {
  let schema: object;

  beforeEach(() => {
    schema = z.toJSONSchema(input, { io: 'input' });
  });

  it('is an object, or Claude Code drops the tool', () => {
    expect(schema).toHaveProperty('type', 'object');
  });
});
