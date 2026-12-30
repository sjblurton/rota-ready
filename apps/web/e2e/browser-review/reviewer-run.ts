import path from 'node:path';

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

export function refusedTools(line: string) {
  const { type, subtype, tools = [] } = JSON.parse(line) as OutputLine;
  const isStartLine = type === 'system' && subtype === 'init';
  const hasOnlyAppTools = tools.length > 0 && tools.every((tool) => tool.startsWith(`mcp__${TOOL_SERVER}__`));
  return isStartLine && !hasOnlyAppTools ? tools : null;
}
