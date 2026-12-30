import { beforeEach, describe, expect, it } from 'vitest';
import type { Brief } from './brief.ts';
import { noFindings, reportMarkdown, SCREEN_SIZE, unreportedIn, VERDICT } from './report.ts';

const brief: Brief = {
  screens: [{ screen: 'The Staff list', wants: 'add somebody' }],
  pictures: [{ file: '/pictures/step.png', step: 'Click Publish.' }],
};

describe('when the reviewer never reports on what it was asked to look at', () => {
  let report: string;

  beforeEach(() => {
    report = reportMarkdown(brief, noFindings());
  });

  it('says the screen is not checked', () => {
    expect(report).toContain('### 1. The Staff list: Not checked');
  });

  it('says the picture is not checked', () => {
    expect(report).toContain('1. **Not checked.** Step: Click Publish.');
  });

  it('counts both as never reported', () => {
    expect(unreportedIn(report)).toHaveLength(2);
  });
});

describe('when the reviewer reports a screen and a picture', () => {
  let report: string;

  beforeEach(() => {
    const findings = noFindings();
    findings.screens.set(1, {
      verdict: VERDICT.clear,
      purpose: 'Who works here.',
      nextStep: 'Add one.',
      notes: 'Nothing',
    });
    findings.kept.push({ screen: 1, size: SCREEN_SIZE.phone, file: 'screen-1-phone-1.png' });
    findings.pictures.set(1, { matches: false, shows: 'The ring is on Compare.' });
    report = reportMarkdown(brief, findings);
  });

  it('gives the screen its verdict, answers and picture', () => {
    expect(report).toContain(
      [
        '### 1. The Staff list: Clear',
        '- What it is for: Who works here.',
        '- What to do next: Add one.',
        '- Noticed: Nothing',
        '![screen 1, phone](screen-1-phone-1.png)',
      ].join('\n'),
    );
  });

  it('says the picture does not show its step', () => {
    expect(report).toContain('**Does not show its step.** Step: Click Publish. The ring is on Compare.');
  });
});

describe('when the reviewer reports that it could not check them', () => {
  let report: string;

  beforeEach(() => {
    const findings = noFindings();
    findings.screens.set(1, { verdict: VERDICT.notChecked, notes: 'I could not sign in.' });
    findings.pictures.set(1, { matches: false, shows: 'A blank box.' });
    report = reportMarkdown(brief, findings);
  });

  it('counts nothing as never reported', () => {
    expect(unreportedIn(report)).toEqual([]);
  });
});
