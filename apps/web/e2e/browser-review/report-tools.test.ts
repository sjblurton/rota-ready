import { beforeEach, describe, expect, it } from 'vitest';
import { LOOK, type Brief } from './brief.ts';
import type { Tool } from './mcp-server.ts';
import { reportTools } from './report-tools.ts';
import { noFindings, SCREEN_SIZE, VERDICT, WHY, type Findings } from './report.ts';

const fullTest: Brief = {
  title: 'Staff pages',
  screens: [
    { screen: 'Staff list', wants: 'find somebody' },
    { screen: 'One person', wants: 'remove them' },
  ],
  pictures: [],
  look: LOOK.full,
};

const seen = { verdict: VERDICT.clear, purpose: 'Who works here.', next_step: 'Add one.', notes: 'Nothing' };

const cutShort = {
  screen: 1,
  size: SCREEN_SIZE.phone,
  why: WHY.broken,
  moves: false,
  sentence: 'The list never stops spinning.',
  picture: 5,
  steps: ['Press Staff.', 'It spins.'],
};

let findings: Findings;
let tools: Tool[];

function callTool(name: string, input: object = {}) {
  const wanted = tools.find((one) => one.name === name);
  if (!wanted) {
    throw new Error(`No tool ${name}`);
  }
  return wanted.call(input);
}

function started(brief: Brief) {
  findings = noFindings();
  for (const screen of [1, 2]) {
    findings.kept.push(
      { screen, size: SCREEN_SIZE.phone, file: `screen-${screen}-phone-1.png` },
      { screen, size: SCREEN_SIZE.computer, file: `screen-${screen}-computer-1.png` },
    );
  }
  tools = reportTools({
    brief,
    findings,
    checklist: 'Double-click every button.',
    isBroken: () => false,
    onSaved: () => undefined,
  });
}

async function reportBothScreens() {
  await callTool('report_screen', { ...seen, screen: 1 });
  await callTool('report_screen', { ...seen, screen: 2 });
}

describe.each([
  { done: 'no screen', screens: [], waiting: '1, 2' },
  { done: 'one screen of two', screens: [1], waiting: '2' },
])('when breaking is started with $done reported', ({ screens, waiting }) => {
  let asked: Promise<unknown>;

  beforeEach(async () => {
    started(fullTest);
    for (const screen of screens) {
      await callTool('report_screen', { ...seen, screen });
    }
    asked = callTool('start_breaking');
    asked.catch(() => undefined);
  });

  it('refuses', async () => {
    await expect(asked).rejects.toThrow(`Still to report: ${waiting}.`);
  });

  it('leaves the breaking tools locked', () => {
    expect(findings.isBreaking).toBe(false);
  });
});

describe('when breaking is started after the last screen is reported', () => {
  let answer: unknown;

  beforeEach(async () => {
    started(fullTest);
    await reportBothScreens();
    answer = await callTool('start_breaking');
  });

  it('gives the checklist', () => {
    expect(answer).toEqual([{ type: 'text', text: 'Double-click every button.' }]);
  });

  it('unlocks the breaking tools', () => {
    expect(findings.isBreaking).toBe(true);
  });
});

describe.each([
  { verdict: VERDICT.clear, report: seen },
  { verdict: VERDICT.notChecked, report: { verdict: VERDICT.notChecked, notes: 'It was easy.' } },
])('when a screen is reported again as $verdict after breaking starts', ({ report }) => {
  let again: Promise<unknown>;

  beforeEach(async () => {
    started(fullTest);
    await reportBothScreens();
    await callTool('start_breaking');
    again = callTool('report_screen', { ...report, screen: 1, notes: 'It was easy.' });
    again.catch(() => undefined);
  });

  it('refuses', async () => {
    await expect(again).rejects.toThrow('the first try is written down');
  });

  it('keeps the first try as it was', () => {
    expect(findings.screens.get(1)?.notes).toBe('Nothing');
  });
});

describe('when a problem uses a GIF that was cut short', () => {
  beforeEach(async () => {
    started(fullTest);
    findings.kept.push({ screen: 1, size: SCREEN_SIZE.phone, file: 'screen-1-phone-2.gif', isCut: true });
    await callTool('report_problem', cutShort);
  });

  it('remembers that for the report', () => {
    expect(findings.problems.map(({ isCut }) => isCut)).toEqual([true]);
  });
});
