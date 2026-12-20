import { execFile } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { beforeEach, describe, expect, it } from 'vitest';

const loggerFile = fileURLToPath(new URL('script-logger.ts', import.meta.url));

const { NO_COLOR: _noColor, ...environment } = process.env;

type ScriptRun = { stdout: string; stderr: string; code: number };

function run(body: string) {
  const source = `import { scriptLog } from ${JSON.stringify(loggerFile)};\n${body}`;
  return new Promise<ScriptRun>((resolve) => {
    execFile(
      process.execPath,
      ['--import', 'tsx', '--input-type=module', '-e', source],
      {
        cwd: fileURLToPath(new URL('../../..', import.meta.url)),
        env: { ...environment, GITHUB_ACTIONS: 'true', FORCE_COLOR: '1' },
      },
      (error, stdout, stderr) => {
        resolve({ stdout, stderr, code: error ? Number(error.code) : 0 });
      },
    );
  });
}

describe('when a script prints lines and exits straight away', () => {
  let result: ScriptRun;

  beforeEach(async () => {
    result = await run(`scriptLog.info('first line\\nsecond line');\nscriptLog.info('third line');\nprocess.exit(0);`);
  });

  it('prints the text with no time or level in front, as plain lines', () => {
    expect(result.stdout).toBe('first line\nsecond line\nthird line\n');
  });

  it('prints nothing to stderr', () => {
    expect(result.stderr).toBe('');
  });
});

describe('when a script logs an error and exits with a code', () => {
  let result: ScriptRun;

  beforeEach(async () => {
    result = await run(`scriptLog.info('progress');\nscriptLog.error('it broke');\nprocess.exit(3);`);
  });

  it('keeps the message on stderr', () => {
    expect(result.stderr).toBe('it broke\n');
  });

  it('keeps stdout free of the error', () => {
    expect(result.stdout).toBe('progress\n');
  });

  it('exits with the same code', () => {
    expect(result.code).toBe(3);
  });
});

describe('when a CI step prints a GitHub annotation', () => {
  let result: ScriptRun;

  beforeEach(async () => {
    result = await run(`scriptLog.info('::error::drift found');\nprocess.exit(0);`);
  });

  it('starts the line with the annotation, with no colour codes', () => {
    expect(result.stdout).toBe('::error::drift found\n');
  });
});
