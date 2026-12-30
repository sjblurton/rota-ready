import path from 'node:path';
import { TOOL_NAMES } from './tool-names.ts';

const TOOL_SERVER = 'app';

const PASSED_ON = new Set(['HOME', 'PATH', 'USER', 'LANG', 'XDG_RUNTIME_DIR', 'CLAUDE_CONFIG_DIR']);

export function reviewerEnvironment(environment: NodeJS.ProcessEnv) {
  return Object.fromEntries(Object.entries(environment).filter(([name]) => PASSED_ON.has(name)));
}

type ReviewerArguments = { instructions: string; toolConfigFile: string };

export function reviewerArguments({ instructions, toolConfigFile }: ReviewerArguments) {
  return [
    '--print',
    '--model=sonnet',
    `--system-prompt=${instructions}`,
    '--tools=',
    '--strict-mcp-config',
    `--mcp-config=${toolConfigFile}`,
    `--allowedTools=mcp__${TOOL_SERVER}`,
    '--permission-mode=dontAsk',
    '--setting-sources=',
    '--disable-slash-commands',
    '--no-session-persistence',
    '--output-format=stream-json',
    '--verbose',
  ];
}

type ToolConfigArguments = { appUrl: string; briefFile: string; outFolder: string };

export function toolConfig({ appUrl, briefFile, outFolder }: ToolConfigArguments) {
  return {
    mcpServers: {
      [TOOL_SERVER]: {
        command: process.execPath,
        args: [path.join(import.meta.dirname, 'app-tools.ts')],
        env: { BROWSER_REVIEW_APP_URL: appUrl, BROWSER_REVIEW_BRIEF: briefFile, BROWSER_REVIEW_OUT: outFolder },
      },
    },
  };
}

type OutputLine = { type: string; subtype?: string; tools?: string[] };

function listed(names: string[]) {
  return names.join(', ') || 'none';
}

export function toolsRefusal(line: string) {
  const { type, subtype, tools = [] } = JSON.parse(line) as OutputLine;
  if (type !== 'system' || subtype !== 'init') {
    return null;
  }
  const expected: string[] = TOOL_NAMES.map((name) => `mcp__${TOOL_SERVER}__${name}`);
  const extra = tools.filter((tool) => !expected.includes(tool));
  const missing = expected.filter((tool) => !tools.includes(tool));
  if (extra.length === 0 && missing.length === 0) {
    return null;
  }
  return `The reviewer must have the app's tools and no others. Extra: ${listed(extra)}. Missing: ${listed(missing)}.`;
}
