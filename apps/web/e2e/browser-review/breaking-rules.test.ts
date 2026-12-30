import { beforeEach, describe, expect, it } from 'vitest';
import type { Brief } from './brief.ts';
import type { Tool } from './mcp-server.ts';
import { reportTools } from './report-tools.ts';
import { CHECK, CHECK_RESULT, noFindings, RESULT, SCREEN_SIZE, TRIED, WHY, type Findings } from './report.ts';

const brief: Brief = {
  title: 'Staff pages',
  screens: [{ screen: 'Staff list', wants: 'find somebody' }],
  pictures: [],
  criteria: ['An Owner can archive somebody.'],
};

const problem = {
  screen: 1,
  size: SCREEN_SIZE.phone,
  why: WHY.broken,
  moves: false,
  sentence: 'Save spins for ever.',
  picture: 1,
  steps: ['Press Staff.', 'The button spins.'],
};

let findings: Findings;
let tools: Tool[];
let isBroken: boolean;

function callTool(name: string, input: object = {}) {
  const wanted = tools.find((one) => one.name === name);
  if (!wanted) {
    throw new Error(`No tool ${name}`);
  }
  return wanted.call(input);
}

function started(given: Brief = brief) {
  findings = noFindings();
  findings.kept.push({ screen: 1, size: SCREEN_SIZE.phone, file: 'screen-1-phone-1.png' });
  isBroken = false;
  tools = reportTools({
    brief: given,
    findings,
    checklist: 'Double-click every button.',
    isBroken: () => isBroken,
    onSaved: () => undefined,
  });
}

function readyToBreak() {
  started();
  findings.screens.set(1, { verdict: 'clear', notes: 'Nothing' });
  findings.isTicketRead = true;
  findings.criteria.set(1, { result: RESULT.met, saw: 'Done.' });
}

function refusedLater(name: string, input: object = {}) {
  const asked = callTool(name, input);
  asked.catch(() => undefined);
  return asked;
}

const check = ({ name, result = CHECK_RESULT.held }: { name: string; result?: string }) => ({
  screen: 1,
  check: name,
  result,
  saw: 'It said it could not save.',
});

describe('when breaking is started in a quick look', () => {
  let asked: Promise<unknown>;

  beforeEach(() => {
    started({ ...brief, criteria: [] });
    asked = refusedLater('start_breaking');
  });

  it('refuses', async () => {
    await expect(asked).rejects.toThrow('quick look');
  });
});

describe('when breaking is started before the ticket is read', () => {
  let asked: Promise<unknown>;

  beforeEach(() => {
    started();
    asked = refusedLater('start_breaking');
  });

  it('refuses', async () => {
    await expect(asked).rejects.toThrow('read_ticket');
  });
});

describe('when breaking is started with a point of the ticket still to report', () => {
  let asked: Promise<unknown>;

  beforeEach(() => {
    readyToBreak();
    findings.criteria.clear();
    asked = refusedLater('start_breaking');
  });

  it('refuses', async () => {
    await expect(asked).rejects.toThrow('report_criterion');
  });
});

describe('when breaking is started with everything written down', () => {
  let answer: unknown;

  beforeEach(async () => {
    readyToBreak();
    answer = await callTool('start_breaking');
  });

  it('hands over the checklist', () => {
    expect(answer).toEqual([{ type: 'text', text: 'Double-click every button.' }]);
  });
});

describe('when an attempt is reported before breaking has started', () => {
  let asked: Promise<unknown>;

  beforeEach(() => {
    readyToBreak();
    asked = refusedLater('report_check', check({ name: CHECK.neighbours }));
  });

  it('refuses', async () => {
    await expect(asked).rejects.toThrow('start_breaking');
  });
});

describe.each([
  { name: CHECK.failure, tried: [TRIED.fail], missing: 'break_requests' },
  { name: CHECK.failure, tried: [TRIED.hang], missing: 'break_requests' },
  { name: CHECK.twoTabs, tried: [], missing: 'open_tab' },
  { name: CHECK.focus, tried: [], missing: 'focused' },
])('when $name is called held after trying only $tried', ({ name, tried, missing }) => {
  let asked: Promise<unknown>;

  beforeEach(async () => {
    readyToBreak();
    await callTool('start_breaking');
    for (const what of tried) {
      findings.tried.add(`1:${what}`);
    }
    asked = refusedLater('report_check', check({ name }));
  });

  it('refuses', async () => {
    await expect(asked).rejects.toThrow(missing);
  });
});

describe('when an attempt is called broken with no problem reported', () => {
  let asked: Promise<unknown>;

  beforeEach(async () => {
    readyToBreak();
    await callTool('start_breaking');
    asked = refusedLater('report_check', check({ name: CHECK.neighbours, result: CHECK_RESULT.broke }));
  });

  it('refuses', async () => {
    await expect(asked).rejects.toThrow('report_problem');
  });
});

describe('when another attempt is reported with requests still broken', () => {
  let asked: Promise<unknown>;

  beforeEach(async () => {
    readyToBreak();
    await callTool('start_breaking');
    isBroken = true;
    asked = refusedLater('report_check', check({ name: CHECK.neighbours }));
  });

  it('refuses until they are mended', async () => {
    await expect(asked).rejects.toThrow('mend_requests');
  });
});

describe('when a problem that moves is sent with a still picture', () => {
  let asked: Promise<unknown>;

  beforeEach(() => {
    started();
    asked = refusedLater('report_problem', { ...problem, moves: true });
  });

  it('asks for a GIF', async () => {
    await expect(asked).rejects.toThrow('start_recording');
  });
});

describe('when a problem that moves is sent with a GIF', () => {
  beforeEach(async () => {
    started();
    findings.kept.push({ screen: 1, size: SCREEN_SIZE.phone, file: 'screen-1-phone-2.gif' });
    await callTool('report_problem', { ...problem, moves: true, picture: 2 });
  });

  it('keeps the problem with its GIF', () => {
    expect(findings.problems.map(({ file }) => file)).toEqual(['screen-1-phone-2.gif']);
  });
});
