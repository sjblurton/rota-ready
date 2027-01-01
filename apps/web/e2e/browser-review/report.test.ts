import { beforeEach, describe, expect, it } from 'vitest';
import { LOOK, type Brief } from './brief.ts';
import { noFindings, reportMarkdown, SCREEN_SIZE, SEVERITY, unreportedIn, VERDICT } from './report.ts';

const brief: Brief = {
  title: 'Staff pages',
  screens: [
    { screen: 'Staff list', wants: 'find somebody' },
    { screen: 'One person', wants: 'remove them' },
  ],
  pictures: [],
  look: LOOK.quick,
};

const seen = { purpose: 'Who works here.', nextStep: 'Add one.', notes: 'Nothing' };

function bothClear() {
  const findings = noFindings();
  findings.screens.set(1, { ...seen, verdict: VERDICT.clear });
  findings.screens.set(2, { ...seen, verdict: VERDICT.clear });
  findings.kept.push({ screen: 1, size: SCREEN_SIZE.phone, file: 'screen-1-phone-1.png' });
  return findings;
}

describe.each([
  { severity: SEVERITY.worthFixing, heading: '**Worth fixing**' },
  { severity: SEVERITY.small, heading: '**Small things**' },
])('when there is a problem marked $severity', ({ severity, heading }) => {
  const indent = ' '.repeat(3);
  let report: string;

  beforeEach(() => {
    const findings = bothClear();
    findings.screens.set(2, { ...seen, verdict: VERDICT.hardToUse });
    findings.screens.set(3, { ...seen, verdict: VERDICT.clear });
    findings.problems.push({
      screen: 2,
      severity,
      sentence: 'On a computer, there is no Archive button.',
      size: SCREEN_SIZE.computer,
      file: 'screen-2-computer-2.png',
      steps: ['Press Staff.', 'You see no Archive.'],
    });
    const screens = [...brief.screens, { screen: 'New person', wants: 'add somebody' }];
    report = reportMarkdown({ ...brief, screens }, findings);
  });

  it('counts the hard screens in the first line', () => {
    expect(report.split('\n', 1)[0]).toBe('**Staff pages: 1 of 3 screens is hard to use**');
  });

  it('marks each screen', () => {
    expect(report).toContain('✅ **Staff list:** clear\n⚠️ **One person:** hard to use');
  });

  const sentence = '1. On a computer, there is no Archive button.';
  const picture = `${indent}<img src="screen-2-computer-2.png" alt="On a computer" width="600">`;

  it('heads it by how much it matters', () => {
    expect(report).toContain(`${heading}\n\n${sentence}`);
  });

  it('puts the picture under the sentence', () => {
    expect(report).toContain(`${sentence}\n\n${picture}`);
  });

  const opened = [`${indent}<details><summary>Try it yourself</summary>`, ''];
  const first = [
    `${indent}1. Run \`pnpm dev:seed\` and sign in as \`dev@seeded.com\` / \`seeded\`.`,
    `${indent}2. Use a computer.`,
  ];

  it('folds the steps under the picture', () => {
    expect(report).toContain([picture, '', ...opened].join('\n'));
  });

  it('starts the steps with how to sign in and which screen to use', () => {
    expect(report).toContain([...opened, ...first].join('\n'));
  });

  it('goes on with the steps the reviewer gave', () => {
    const own = [`${indent}3. Press Staff.`, `${indent}4. You see no Archive.`];

    expect(report).toContain([...first, ...own].join('\n'));
  });
});

describe('when there are no problems', () => {
  let report: string;

  beforeEach(() => {
    report = reportMarkdown(brief, bothClear());
  });

  it('says so in one line', () => {
    expect(report).toContain('\n\nNo problems found.\n\n');
  });

  it('counts the clear screens in the first line', () => {
    expect(report.split('\n', 1)[0]).toBe('**Staff pages: 2 of 2 screens are clear**');
  });

  it('folds away what it tried, with the pictures no problem uses', () => {
    expect(report).toMatch(/<details><summary>Everything it tried<\/summary>[\s\S]*width="240">\n\n<\/details>\n$/);
  });
});

describe('when a screen could not be checked', () => {
  let report: string;
  let unreported: string[];

  beforeEach(() => {
    const findings = bothClear();
    findings.screens.set(2, { verdict: VERDICT.notChecked, notes: 'I could not sign in.' });
    report = reportMarkdown(brief, findings);
    unreported = unreportedIn(report);
  });

  it('counts it in the first line', () => {
    expect(report.split('\n', 1)[0]).toBe('**Staff pages: 1 of 2 screens is clear, 1 not checked**');
  });

  it('gives the reason on its line', () => {
    expect(report).toContain('❔ **One person:** not checked. I could not sign in.');
  });

  it('does not count it as never reported', () => {
    expect(unreported).toEqual([]);
  });
});

describe('when a help picture rings the wrong thing', () => {
  let report: string;

  beforeEach(() => {
    const findings = noFindings();
    findings.pictures.set(1, {
      shows: 'The ring is on Compare.',
      problem: {
        sentence: 'The ring is on Compare, not on the Draft badge.',
        size: SCREEN_SIZE.computer,
        file: 'help-picture-1.png',
        steps: ['Press Help.', 'The ring is on Compare.'],
      },
    });
    const pictured = { ...brief, screens: [], pictures: [{ file: '/step.png', step: 'Open a Draft Week.' }] };
    report = reportMarkdown(pictured, findings);
  });

  it('counts it in the first line', () => {
    expect(report.split('\n', 1)[0]).toBe('**Staff pages: 1 of 1 picture is wrong**');
  });

  it('lists it as worth fixing', () => {
    expect(report).toContain('**Worth fixing**\n\n1. The ring is on Compare, not on the Draft badge.');
  });
});

describe('when the reviewer never reports on what it was asked to look at', () => {
  let report: string;
  let unreported: string[];

  beforeEach(() => {
    report = reportMarkdown(brief, noFindings());
    unreported = unreportedIn(report);
  });

  it('counts each screen as never reported', () => {
    expect(unreported).toHaveLength(2);
  });

  it('does not say there are no problems', () => {
    expect(report).not.toContain('No problems found.');
  });
});

describe('when a problem uses a kept picture', () => {
  let report: string;

  beforeEach(() => {
    const findings = bothClear();
    findings.problems.push({
      screen: 1,
      severity: SEVERITY.small,
      sentence: 'On a phone, the names are cut off.',
      size: SCREEN_SIZE.phone,
      file: 'screen-1-phone-1.png',
      steps: ['Press Staff.', 'The names end in dots.'],
    });
    report = reportMarkdown(brief, findings);
  });

  it('shows the picture once', () => {
    expect(report.split('src="screen-1-phone-1.png"')).toHaveLength(2);
  });
});

describe('when the GIF of a problem was cut short', () => {
  let report: string;

  beforeEach(() => {
    const findings = bothClear();
    findings.problems.push({
      screen: 1,
      severity: SEVERITY.small,
      sentence: 'The button spins for ever.',
      size: SCREEN_SIZE.phone,
      file: 'screen-1-phone-1.gif',
      isCut: true,
      steps: ['Press Save.'],
    });
    report = reportMarkdown(brief, findings);
  });

  it('says so on the line of the problem', () => {
    expect(report).toContain('1. The button spins for ever. (The GIF is cut short.)');
  });
});

describe('when there are problems of both kinds', () => {
  let report: string;

  beforeEach(() => {
    const findings = bothClear();
    const problem = { screen: 1, size: SCREEN_SIZE.phone, file: 'screen-1-phone-1.png', steps: ['Press Staff.'] };
    findings.problems.push(
      { ...problem, severity: SEVERITY.small, sentence: 'The names are cut off.' },
      { ...problem, severity: SEVERITY.worthFixing, sentence: 'There is no Archive button.' },
      { ...problem, severity: SEVERITY.small, sentence: 'The dates are cut off.' },
    );
    report = reportMarkdown(brief, findings);
  });

  it('numbers them in one run', () => {
    expect(report.match(/^\d+(?=\. )/gm)).toEqual(['1', '2', '3']);
  });

  it('puts the ones worth fixing first', () => {
    expect(report).toContain('**Worth fixing**\n\n1. There is no Archive button.');
  });
});

describe('when a picture shows its step', () => {
  let tried: string;

  beforeEach(() => {
    const findings = bothClear();
    findings.pictures.set(1, { shows: 'The ring is on the Draft badge.' });
    const pictured = { ...brief, pictures: [{ file: '/step.png', step: 'Open a Draft Week.' }] };
    const report = reportMarkdown(pictured, findings);
    tried = report.slice(report.indexOf('<summary>Everything it tried</summary>'));
  });

  it.each(['Staff list', 'One person'])('folds away what it noticed on %s', (screen) => {
    expect(tried).toContain(
      `**${screen}**\n\n- What it is for: Who works here.\n- What to do next: Add one.\n- Noticed: Nothing`,
    );
  });

  it('folds away what the picture shows', () => {
    expect(tried).toContain('- Step: Open a Draft Week.\n- Shows: The ring is on the Draft badge.');
  });
});
