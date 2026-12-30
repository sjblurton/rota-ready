import { beforeEach, describe, expect, it } from 'vitest';
import { TOOL_NAMES } from './tool-names.ts';
import { toolConfig, toolsRefusal, reviewerArguments, reviewerEnvironment } from './reviewer-run.ts';

describe('when the reviewer is started', () => {
  let started: string[];

  beforeEach(() => {
    started = reviewerArguments({ instructions: 'Look.', toolConfigFile: '/tmp/tools.json' });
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
