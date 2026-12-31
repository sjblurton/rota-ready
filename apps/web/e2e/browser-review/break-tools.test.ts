import { beforeEach, describe, expect, it } from 'vitest';
import { breakTools } from './break-tools.ts';
import { text, type Tool } from './mcp-server.ts';
import { BREAK, REQUESTS } from './outage.ts';
import { noFindings, TRIED, type Findings } from './report.ts';

let findings: Findings;
let tools: Tool[];
let done: string[];

const does = (what: string) => () => {
  done.push(what);
  return Promise.resolve([text(what)]);
};

type StartedArguments = { isOffline?: boolean; failing?: boolean };

function started({ isOffline = false, failing = false }: StartedArguments = {}) {
  findings = noFindings();
  done = [];
  const opens = failing ? () => Promise.reject(new Error('The page did not open.')) : does('open tab');
  tools = breakTools({
    screens: [
      { screen: 'Staff list', wants: 'find somebody' },
      { screen: 'Staff page', wants: 'change a name' },
    ],
    findings,
    isOffline: () => isOffline,
    controls: {
      paste: does('paste'),
      doubleClick: does('double click'),
      openTab: opens,
      switchTab: does('switch tab'),
      breakRequests: does('break requests'),
      focused: does('focused'),
    },
  });
}

function callTool(name: string, input: object) {
  const wanted = tools.find((one) => one.name === name);
  if (!wanted) {
    throw new Error(`No tool ${name}`);
  }
  return wanted.call(input);
}

const breakage = { screen: 1, how: BREAK.hang, which: REQUESTS.saving };

const CALLS = [
  { name: 'paste', input: { what: 'long' } },
  { name: 'double_click', input: { x: 1, y: 1 } },
  { name: 'open_tab', input: { screen: 1 } },
  { name: 'switch_tab', input: {} },
  { name: 'break_requests', input: breakage },
  { name: 'focused', input: { screen: 1 } },
];

describe.each(CALLS)('when $name is called before breaking has started', ({ name, input }) => {
  let asked: Promise<unknown>;

  beforeEach(() => {
    started();
    asked = callTool(name, input);
    asked.catch(() => undefined);
  });

  it('refuses', async () => {
    await expect(asked).rejects.toThrow('start_breaking');
  });
});

describe.each(CALLS)('when $name is refused', ({ name, input }) => {
  beforeEach(async () => {
    started();
    await callTool(name, input).catch(() => undefined);
  });

  it('does not touch the app', () => {
    expect(done).toEqual([]);
  });
});

describe.each([
  { name: 'break_requests', input: breakage, tried: `1:${TRIED.hang}` },
  { name: 'break_requests', input: { ...breakage, how: BREAK.fail }, tried: `1:${TRIED.fail}` },
  { name: 'break_requests', input: { ...breakage, screen: 2 }, tried: `2:${TRIED.hang}` },
  { name: 'open_tab', input: { screen: 1 }, tried: `1:${TRIED.secondTab}` },
  { name: 'open_tab', input: { screen: 2 }, tried: `2:${TRIED.secondTab}` },
  { name: 'focused', input: { screen: 1 }, tried: `1:${TRIED.focused}` },
  { name: 'focused', input: { screen: 2 }, tried: `2:${TRIED.focused}` },
])('when $name is used while breaking', ({ name, input, tried }) => {
  beforeEach(async () => {
    started();
    findings.isBreaking = true;
    await callTool(name, input);
  });

  it('is written down as tried on that screen', () => {
    expect([...findings.tried]).toEqual([tried]);
  });
});

describe('when a second tab is asked for while offline', () => {
  let asked: Promise<unknown>;

  beforeEach(() => {
    started({ isOffline: true });
    findings.isBreaking = true;
    asked = callTool('open_tab', { screen: 1 });
    asked.catch(() => undefined);
  });

  it('refuses', async () => {
    await expect(asked).rejects.toThrow('mend_requests');
  });

  it('opens nothing', () => {
    expect(done).toEqual([]);
  });
});

describe('when a tool does not work', () => {
  beforeEach(async () => {
    started({ failing: true });
    findings.isBreaking = true;
    await callTool('open_tab', { screen: 1 }).catch(() => undefined);
  });

  it('is not written down as tried', () => {
    expect([...findings.tried]).toEqual([]);
  });
});
