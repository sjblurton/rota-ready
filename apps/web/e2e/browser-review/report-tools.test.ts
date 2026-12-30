import { beforeEach, describe, expect, it } from 'vitest';
import type { Brief } from './brief.ts';
import type { Tool } from './mcp-server.ts';
import { reportTools } from './report-tools.ts';
import { noFindings, RESULT, SCREEN_SIZE, VERDICT, WHY, type Findings } from './report.ts';

const fullTest: Brief = {
  title: 'Staff pages',
  screens: [
    { screen: 'Staff list', wants: 'find somebody' },
    { screen: 'One person', wants: 'remove them' },
  ],
  pictures: [],
  criteria: ['An Owner can archive somebody.', 'The list says who was archived.'],
};

const seen = { verdict: VERDICT.clear, purpose: 'Who works here.', next_step: 'Add one.', notes: 'Nothing' };

const missed = {
  screen: 1,
  size: SCREEN_SIZE.phone,
  why: WHY.missedTicket,
  moves: false,
  sentence: 'The list never says who was archived.',
  picture: 1,
  steps: ['Press Staff.', 'No name is there.'],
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
  tools = reportTools({ brief, findings, checklist: '', isBroken: () => false, onSaved: () => undefined });
}

async function reportBothScreens() {
  await callTool('report_screen', { ...seen, screen: 1 });
  await callTool('report_screen', { ...seen, screen: 2 });
}

describe.each([
  { done: 'no screen', screens: [] },
  { done: 'one screen of two', screens: [1] },
])('when the ticket is asked for with $done reported', ({ screens }) => {
  let asked: Promise<unknown>;

  beforeEach(async () => {
    started(fullTest);
    for (const screen of screens) {
      await callTool('report_screen', { ...seen, screen });
    }
    asked = callTool('read_ticket');
    asked.catch(() => undefined);
  });

  it('refuses', async () => {
    await expect(asked).rejects.toThrow('Report every screen first');
  });

  it('leaves the ticket unread', () => {
    expect(findings.isTicketRead).toBe(false);
  });
});

describe('when the ticket is asked for with every screen reported', () => {
  let answer: unknown;

  beforeEach(async () => {
    started(fullTest);
    await reportBothScreens();
    answer = await callTool('read_ticket');
  });

  it('gives the criteria by number', () => {
    expect(answer).toEqual([
      { type: 'text', text: '1. An Owner can archive somebody.\n2. The list says who was archived.' },
    ]);
  });
});

describe('when a quick look asks for a ticket', () => {
  let asked: Promise<unknown>;

  beforeEach(() => {
    started({ ...fullTest, criteria: [] });
    asked = callTool('read_ticket');
    asked.catch(() => undefined);
  });

  it('says there is none', async () => {
    await expect(asked).rejects.toThrow('there is no ticket to read');
  });
});

describe.each([
  { verdict: VERDICT.clear, report: seen },
  { verdict: VERDICT.notChecked, report: { verdict: VERDICT.notChecked, notes: 'It was easy.' } },
])('when a screen is reported again as $verdict after the ticket is read', ({ report }) => {
  let again: Promise<unknown>;

  beforeEach(async () => {
    started(fullTest);
    await reportBothScreens();
    await callTool('read_ticket');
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

describe('when a point is reported before the ticket is read', () => {
  let reported: Promise<unknown>;

  beforeEach(() => {
    started(fullTest);
    reported = callTool('report_criterion', { criterion: 1, result: RESULT.met, saw: 'It was archived.' });
    reported.catch(() => undefined);
  });

  it('refuses', async () => {
    await expect(reported).rejects.toThrow('read_ticket first');
  });
});

describe('when a problem says it missed the ticket before the ticket is read', () => {
  let reported: Promise<unknown>;

  beforeEach(() => {
    started(fullTest);
    reported = callTool('report_problem', { ...missed, criterion: 2 });
    reported.catch(() => undefined);
  });

  it('refuses', async () => {
    await expect(reported).rejects.toThrow('read_ticket first');
  });
});

describe('when the ticket has been read', () => {
  beforeEach(async () => {
    started(fullTest);
    await reportBothScreens();
    await callTool('read_ticket');
  });

  describe('when a point is called missing with a problem for another point only', () => {
    let reported: Promise<unknown>;

    beforeEach(async () => {
      await callTool('report_problem', { ...missed, criterion: 1 });
      reported = callTool('report_criterion', { criterion: 2, result: RESULT.notMet, saw: 'No name.' });
      reported.catch(() => undefined);
    });

    it('refuses', async () => {
      await expect(reported).rejects.toThrow('report_problem first');
    });
  });

  describe('when a problem names a point the ticket does not have', () => {
    let reported: Promise<unknown>;

    beforeEach(() => {
      reported = callTool('report_problem', { ...missed, criterion: 3 });
      reported.catch(() => undefined);
    });

    it('refuses', async () => {
      await expect(reported).rejects.toThrow('There is no point 3');
    });
  });

  describe('when a problem that is not about the ticket names a point', () => {
    let reported: Promise<unknown>;

    beforeEach(() => {
      reported = callTool('report_problem', { ...missed, why: WHY.easeOfUse, criterion: 2 });
      reported.catch(() => undefined);
    });

    it('refuses', async () => {
      await expect(reported).rejects.toThrow('only for missed_ticket');
    });
  });

  describe.each([RESULT.met, RESULT.notChecked])('when a point with a problem is then reported %s', (result) => {
    let reported: Promise<unknown>;

    beforeEach(async () => {
      await callTool('report_problem', { ...missed, criterion: 2 });
      reported = callTool('report_criterion', { criterion: 2, result, saw: 'It was under More.' });
      reported.catch(() => undefined);
    });

    it('refuses', async () => {
      await expect(reported).rejects.toThrow('withdraw_problem');
    });
  });

  describe('when the problem for a point is withdrawn', () => {
    beforeEach(async () => {
      await callTool('report_problem', { ...missed, criterion: 1 });
      await callTool('report_problem', { ...missed, criterion: 2 });
      const found = { criterion: 2, result: RESULT.met, saw: 'It was under More.' };
      await callTool('report_criterion', { ...found, withdraw_problem: true });
    });

    it('takes out that problem alone', () => {
      expect(findings.problems.map((problem) => problem.criterion)).toEqual([1]);
    });

    it('saves the point', () => {
      expect(findings.criteria.get(2)?.result).toBe(RESULT.met);
    });
  });

  describe('when a problem is reported for a point already called met', () => {
    beforeEach(async () => {
      await callTool('report_criterion', { criterion: 2, result: RESULT.met, saw: 'It was there.' });
      await callTool('report_problem', { ...missed, criterion: 2 });
    });

    it('drops that answer, so the point is reported again', () => {
      expect(findings.criteria.has(2)).toBe(false);
    });
  });

  describe('when a point is called missing with its problem reported', () => {
    beforeEach(async () => {
      await callTool('report_problem', { ...missed, criterion: 2 });
      await callTool('report_criterion', { criterion: 2, result: RESULT.notMet, saw: 'No name.' });
    });

    it('is saved', () => {
      expect(findings.criteria.get(2)).toEqual({ result: RESULT.notMet, saw: 'No name.' });
    });
  });

  describe('when a problem says it missed the ticket without saying which point', () => {
    let reported: Promise<unknown>;

    beforeEach(() => {
      reported = callTool('report_problem', missed);
      reported.catch(() => undefined);
    });

    it('refuses', async () => {
      await expect(reported).rejects.toThrow('which point');
    });
  });

  describe('when a point the ticket does not have is reported', () => {
    let reported: Promise<unknown>;

    beforeEach(() => {
      reported = callTool('report_criterion', { criterion: 3, result: RESULT.met, saw: 'It was there.' });
      reported.catch(() => undefined);
    });

    it('refuses', async () => {
      await expect(reported).rejects.toThrow('There is no point 3');
    });
  });
});

describe('when a problem uses a GIF that was cut short', () => {
  beforeEach(async () => {
    started(fullTest);
    findings.kept.push({ screen: 1, size: SCREEN_SIZE.phone, file: 'screen-1-phone-2.gif', isCut: true });
    await callTool('report_problem', { ...missed, why: WHY.broken, picture: findings.kept.length });
  });

  it('remembers that for the report', () => {
    expect(findings.problems.map(({ isCut }) => isCut)).toEqual([true]);
  });
});
