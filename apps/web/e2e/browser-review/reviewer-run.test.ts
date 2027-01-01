import { PassThrough } from 'node:stream';
import { beforeEach, describe, expect, it } from 'vitest';
import { TOOL_NAMES } from './tool-names.ts';
import { converse, toolConfig, toolsRefusal, reviewerArguments, reviewerEnvironment } from './reviewer-run.ts';

describe('when the reviewer is started', () => {
  let started: string[];

  beforeEach(() => {
    started = reviewerArguments({ instructions: 'Look.', toolConfigFile: '/tmp/tools.json' });
  });

  it('takes messages one at a time, so it can be answered when it stops', () => {
    expect(started).toContain('--input-format=stream-json');
  });

  it('gets no built-in tool, so it cannot read a file or run a command', () => {
    expect(started).toContain('--tools=');
  });

  it('gets no tool server but the ones it is handed', () => {
    expect(started).toContain('--strict-mcp-config');
  });

  it('may use the app tools without asking', () => {
    expect(started).toContain('--allowedTools=mcp__app');
  });

  it('loads no settings, so no hooks, plugins or instructions of ours', () => {
    expect(started).toContain('--setting-sources=');
  });

  it("is given its instructions in place of Claude Code's", () => {
    expect(started).toContain('--system-prompt=Look.');
  });
});

describe('when the reviewer is handed its tool servers', () => {
  let servers: string[];

  beforeEach(() => {
    const config = toolConfig({ appUrl: 'http://localhost:4000', briefFile: '/tmp/brief.json', outFolder: '/tmp/out' });
    servers = Object.keys(config.mcpServers);
  });

  it('gets the app one alone', () => {
    expect(servers).toEqual(['app']);
  });
});

describe('when the shell that starts it holds keys and a project folder', () => {
  let environment: Record<string, string | undefined>;

  beforeEach(() => {
    environment = reviewerEnvironment({
      HOME: '/home/someone',
      PATH: '/usr/bin',
      ANTHROPIC_API_KEY: 'a-key',
      DATABASE_URL: 'postgresql://db',
      CLAUDE_PROJECT_DIR: '/home/someone/rota-ready',
    });
  });

  it('passes on only what Claude needs to start', () => {
    expect(environment).toEqual({ HOME: '/home/someone', PATH: '/usr/bin' });
  });
});

const appTools = TOOL_NAMES.map((name) => `mcp__app__${name}`);

describe.each([
  { had: 'the app tools', tools: appTools, refusal: null },
  { had: 'a tool that reads files', tools: [...appTools, 'Read'], refusal: 'Extra: Read. Missing: none.' },
  {
    had: "another server's tool",
    tools: [...appTools, 'mcp__filesystem__read_file'],
    refusal: 'Extra: mcp__filesystem__read_file. Missing: none.',
  },
  {
    had: 'an app tool missing',
    tools: appTools.filter((tool) => tool !== 'mcp__app__report_picture'),
    refusal: 'Extra: none. Missing: mcp__app__report_picture.',
  },
])('when the run starts with $had', ({ tools, refusal }) => {
  let given: string | null;

  beforeEach(() => {
    given = toolsRefusal(JSON.stringify({ type: 'system', subtype: 'init', tools }));
  });

  it(refusal ? 'refuses, saying which' : 'allows it', () => {
    expect(given?.replace("The reviewer must have the app's tools and no others. ", '') ?? null).toBe(refusal);
  });
});

describe.each([{ type: 'system', subtype: 'thinking_tokens' }, { type: 'assistant' }])(
  'when a later $type line of the run is read',
  (line) => {
    let refusal: string | null;

    beforeEach(() => {
      refusal = toolsRefusal(JSON.stringify(line));
    });

    it('has nothing to refuse', () => {
      expect(refusal).toBeNull();
    });
  },
);

const done = JSON.stringify({ type: 'result', subtype: 'success', result: 'done' });
const missed = '❔ **Staff:** not checked. The reviewer never reported on it.';

describe('when the reviewer says it is done', () => {
  let input: PassThrough;
  let missing: string[];
  let heard: (line: string) => void;

  const said = () => String(input.read() ?? '');

  beforeEach(() => {
    input = new PassThrough();
    missing = [];
    heard = converse({ brief: 'Look at Staff.', input, unreported: () => missing });
    said();
  });

  describe('with everything reported', () => {
    beforeEach(() => {
      heard(done);
    });

    it('is let go', () => {
      expect(input.writableEnded).toBe(true);
    });
  });

  describe('with a screen unreported', () => {
    let reminder: string;

    beforeEach(() => {
      missing = [missed];
      heard(done);
      reminder = said();
    });

    it('is told which on a line of its own', () => {
      const { message } = JSON.parse(reminder) as { message: { content: string } };

      expect(message.content.split('\n')).toContain(missed);
    });

    it('is told to report each, then reply done', () => {
      const content = ['You are not done. These are still unreported:', missed, 'Report each, then reply: done.'];
      const message = { type: 'user', message: { role: 'user', content: content.join('\n') } };

      expect(reminder).toBe(`${JSON.stringify(message)}\n`);
    });

    it('can carry on', () => {
      expect(input.writableEnded).toBe(false);
    });
  });

  describe('with a screen still unreported a second time', () => {
    beforeEach(() => {
      missing = [missed];
      heard(done);
      heard(done);
    });

    it('is let go', () => {
      expect(input.writableEnded).toBe(true);
    });
  });
});

describe('when the reviewer is still working', () => {
  let input: PassThrough;

  beforeEach(() => {
    input = new PassThrough();
    const heard = converse({ brief: 'Look at Staff.', input, unreported: () => [missed] });
    input.read();
    heard(JSON.stringify({ type: 'assistant' }));
  });

  it('is not interrupted', () => {
    expect(input.read()).toBeNull();
  });
});
