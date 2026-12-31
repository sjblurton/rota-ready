import { beforeEach, describe, expect, it } from 'vitest';
import type { Brief } from './brief.ts';
import { CHECK, CHECK_RESULT, noFindings, reportMarkdown, unreportedIn, type Findings } from './report.ts';

const brief: Brief = {
  title: 'Staff pages',
  screens: [{ screen: 'Staff list', wants: 'find somebody' }],
  pictures: [],
  criteria: ['An Owner can archive somebody.'],
};

function allHeld() {
  const findings = noFindings();
  for (const check of Object.values(CHECK)) {
    findings.checks.set(`1:${check}`, { result: CHECK_RESULT.held, saw: `Tried ${check.length}.` });
  }
  return findings;
}

type WithCheckArguments = { check: string; result: (typeof CHECK_RESULT)[keyof typeof CHECK_RESULT] };

function withCheck(findings: Findings, { check, result }: WithCheckArguments) {
  findings.checks.set(`1:${check}`, { result, saw: 'The button spun for ever.' });
  return findings;
}

describe('when every attempt to break it held up', () => {
  let report: string;

  beforeEach(() => {
    report = reportMarkdown(brief, allHeld());
  });

  it('says so in one line', () => {
    expect(report).toContain('✅ **Trying to break it:** 6 of 6 held up');
  });

  it('lists what was tried in the folded part', () => {
    expect(report.indexOf('- ✅ Old data: Tried 8.')).toBeGreaterThan(report.indexOf('Everything it tried'));
  });
});

describe('when an attempt found a problem', () => {
  let report: string;

  beforeEach(() => {
    report = reportMarkdown(brief, withCheck(allHeld(), { check: CHECK.failure, result: CHECK_RESULT.broke }));
  });

  it('counts it in the status line', () => {
    expect(report).toContain('⚠️ **Trying to break it:** 1 of 6 found a problem');
  });

  it('counts it in the first line', () => {
    expect(report.split('\n', 1)[0]).toContain('1 attempt to break it found a problem');
  });
});

describe('when an attempt could not be made', () => {
  let report: string;

  beforeEach(() => {
    report = reportMarkdown(brief, withCheck(allHeld(), { check: CHECK.twoTabs, result: CHECK_RESULT.notChecked }));
  });

  it('says which and why', () => {
    expect(report).toContain('❔ **Trying to break it, Staff list, two tabs:** not checked. The button spun for ever.');
  });
});

describe('when the reviewer never reports on an attempt', () => {
  let unreported: string[];

  beforeEach(() => {
    const findings = allHeld();
    findings.checks.delete(`1:${CHECK.focus}`);
    unreported = unreportedIn(reportMarkdown(brief, findings));
  });

  it('counts as not reported', () => {
    expect(unreported).toContainEqual(expect.stringContaining('keyboard focus'));
  });
});

describe('when it is a quick look', () => {
  let report: string;

  beforeEach(() => {
    report = reportMarkdown({ ...brief, criteria: [] }, noFindings());
  });

  it('says nothing about breaking it', () => {
    expect(report).not.toContain('break it');
  });
});
