import { beforeEach, describe, expect, it } from 'vitest';
import { refusedTools, reviewerArguments, reviewerEnvironment } from './reviewer-run.ts';

describe('when the reviewer is started', () => {
  let started: string[];

  beforeEach(() => {
    started = reviewerArguments({ instructions: 'Look.', toolConfigFile: '/tmp/tools.json' });
  });

  it('gets no built-in tool, so it cannot read a file or run a command', () => {
    expect(started).toContain('--tools=');
  });

  it('gets no tool server but the app one', () => {
    expect(started).toEqual(expect.arrayContaining(['--strict-mcp-config', '--allowedTools=mcp__app']));
  });

  it('loads no settings, so no hooks, plugins or instructions of ours', () => {
    expect(started).toContain('--setting-sources=');
  });

  it("is given its instructions in place of Claude Code's", () => {
    expect(started).toContain('--system-prompt=Look.');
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

describe.each([
  ['only the app tools', ['mcp__app__look', 'mcp__app__click'], null],
  ['a tool that reads files', ['mcp__app__look', 'Read'], ['mcp__app__look', 'Read']],
  [
    "another server's tool",
    ['mcp__app__look', 'mcp__filesystem__read_file'],
    ['mcp__app__look', 'mcp__filesystem__read_file'],
  ],
  ['no tools at all', [], []],
])('when the run starts with %s', (_what, tools, refused) => {
  it(`${refused ? 'refuses' : 'allows'} it`, () => {
    expect(refusedTools(JSON.stringify({ type: 'system', subtype: 'init', tools }))).toEqual(refused);
  });
});

describe('when a later line of the run is read', () => {
  it('has nothing to refuse', () => {
    expect(refusedTools(JSON.stringify({ type: 'system', subtype: 'thinking_tokens' }))).toBeNull();
  });
});
