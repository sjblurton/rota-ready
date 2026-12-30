import { beforeEach, describe, expect, it } from 'vitest';
import type { Brief } from './brief.ts';
import { checkExpectation, checkPictureReport, checkScreenReport } from './report-rules.ts';
import { noFindings, SCREEN_SIZE, SEVERITY, VERDICT, type Findings } from './report.ts';

function keptAtBothWidths() {
  const findings = noFindings();
  findings.kept.push(
    { screen: 1, size: SCREEN_SIZE.phone, file: 'screen-1-phone-1.png' },
    { screen: 1, size: SCREEN_SIZE.computer, file: 'screen-1-computer-2.png' },
  );
  return findings;
}

const problem = {
  severity: SEVERITY.small,
  sentence: 'The names are cut off.',
  size: SCREEN_SIZE.phone,
  file: 'screen-1-phone-1.png',
  steps: ['Press Staff.', 'The names end in dots.'],
};

function hardToUseWith(problemScreens: number[]) {
  const findings = keptAtBothWidths();
  findings.problems.push(...problemScreens.map((screen) => ({ ...problem, screen })));
  return () => checkScreenReport({ findings, screen: 1, verdict: VERDICT.hardToUse });
}

describe.each([
  ['no problem', []],
  ['a problem on another screen only', [2]],
])('when a screen with %s is called hard to use', (_what, problemScreens) => {
  let report: () => void;

  beforeEach(() => {
    report = hardToUseWith(problemScreens);
  });

  it('refuses it', () => {
    expect(report).toThrow('report_problem first');
  });
});

describe('when a screen with a problem is called hard to use', () => {
  let report: () => void;

  beforeEach(() => {
    report = hardToUseWith([1]);
  });

  it('takes it', () => {
    expect(report).not.toThrow();
  });
});

describe('when a picture is reported without being looked at', () => {
  let findings: Findings;

  beforeEach(() => {
    findings = noFindings();
    findings.lookedAt.add(2);
  });

  it('refuses it', () => {
    expect(() => checkPictureReport({ findings, picture: 1 })).toThrow('given_picture first');
  });
});

describe('when a picture is reported after being looked at', () => {
  let findings: Findings;

  beforeEach(() => {
    findings = noFindings();
    findings.lookedAt.add(1);
  });

  it('takes it', () => {
    expect(() => checkPictureReport({ findings, picture: 1 })).not.toThrow();
  });
});

const quickLook: Brief = { title: 'Staff pages', screens: [], pictures: [], criteria: [] };
const fullTest: Brief = { ...quickLook, criteria: ['An Owner can archive somebody.'] };

describe.each([
  { said: 'nothing', expecting: undefined },
  { said: 'only a space', expecting: ' ' },
])('when a click in the blind try says $said about what is expected', ({ expecting }) => {
  let click: () => void;

  beforeEach(() => {
    click = () => checkExpectation({ brief: fullTest, findings: noFindings(), expecting });
  });

  it('refuses it', () => {
    expect(click).toThrow('what you expect');
  });
});

describe.each([
  {
    when: 'a click in the blind try says what is expected',
    brief: fullTest,
    isRead: false,
    expecting: 'The Staff tab',
  },
  { when: 'a click comes after the ticket is read', brief: fullTest, isRead: true, expecting: undefined },
  { when: 'a click is part of a quick look', brief: quickLook, isRead: false, expecting: undefined },
])('when $when', ({ brief, isRead, expecting }) => {
  let click: () => void;

  beforeEach(() => {
    const findings = { ...noFindings(), isTicketRead: isRead };
    click = () => checkExpectation({ brief, findings, expecting });
  });

  it('takes it', () => {
    expect(click).not.toThrow();
  });
});
