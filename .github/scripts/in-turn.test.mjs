import { spawn, spawnSync } from 'node:child_process';
import { once } from 'node:events';
import { chmodSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { availableParallelism, tmpdir } from 'node:os';
import path from 'node:path';
import process from 'node:process';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

const script = path.join(import.meta.dirname, 'in-turn.sh');

describe('in-turn', () => {
  let root;
  let env;

  function runToTheEnd(...command) {
    return spawnSync(script, command, { encoding: 'utf8', env, timeout: 5000 });
  }

  async function startRun(...queue) {
    const untilToldToEnd = 'echo started; until [ -e "$GO" ]; do sleep 0.05; done';
    const run = spawn(script, [...queue, 'sh', '-c', untilToldToEnd], { env });
    await once(run.stdout, 'data');
    return run;
  }

  beforeEach(() => {
    root = mkdtempSync(path.join(tmpdir(), 'in-turn-'));
    const { ROTA_READY_IN_TURN: _alreadyInTurn, ...ownEnv } = process.env;
    env = { ...ownEnv, XDG_RUNTIME_DIR: root, LOG: path.join(root, 'log'), GO: path.join(root, 'go') };
  });

  afterEach(() => {
    rmSync(root, { recursive: true, force: true });
  });

  it("exits with the command's exit code", () => {
    expect(runToTheEnd('sh', '-c', 'exit 7').status).toBe(7);
  });

  it.runIf(availableParallelism() > 2)('leaves two processor threads free', () => {
    expect(Number(runToTheEnd('nproc').stdout)).toBe(availableParallelism() - 2);
  });

  it.runIf(availableParallelism() > 2)('leaves two processor threads free in a browser review', () => {
    expect(Number(runToTheEnd('--browser-review', 'nproc').stdout)).toBe(availableParallelism() - 2);
  });

  it('runs a command that uses in-turn itself', () => {
    const { status, stdout } = runToTheEnd(script, 'echo', 'inner ran');
    expect([status, stdout]).toEqual([0, 'inner ran\n']);
  });

  it('refuses to run without a command', () => {
    const { status, stderr } = runToTheEnd();
    expect([status, stderr]).toEqual([2, 'Usage: pnpm in-turn [--full] <command> [<argument>...]\n']);
  });

  describe('with an e2e command', () => {
    const journey = ['pnpm', '--filter', '@rota-ready/web', 'e2e:isolated'];
    const refusal =
      'in-turn: this runs the whole e2e suite. Run only the test files you added or changed, CI runs the rest:\n' +
      '  pnpm in-turn pnpm --filter @rota-ready/web e2e:isolated <file>\n' +
      'To run the whole suite on purpose: pnpm in-turn --full <command>\n';

    beforeEach(() => {
      for (const name of ['pnpm', 'playwright']) {
        writeFileSync(path.join(root, name), '#!/bin/sh\necho ran "$@"\n');
        chmodSync(path.join(root, name), 0o755);
      }
      env.PATH = `${root}${path.delimiter}${env.PATH}`;
    });

    it.each([
      [journey],
      [[...journey, '--workers=2']],
      [[...journey, '--workers', '2', '--repeat-each', '10']],
      [[...journey, 'e2e/']],
      [['pnpm', '--filter', '@rota-ready/web', 'e2e']],
      [['pnpm', '-C', 'apps/web', 'run', 'e2e:dev-servers']],
      [['pnpm', '--filter', '@rota-ready/web', 'exec', 'playwright', 'test']],
      [['playwright', 'test', '--config', 'playwright.config.ts']],
      [['env', 'E2E_BUILDS=true', ...journey]],
      [[...journey, '--reporter', 'line']],
      [[...journey, '--trace', 'on']],
      [[...journey, '--last-failed']],
      [[...journey, '--shard=1/4']],
      [[...journey, '--project=firefox']],
      [['pnpm', '--workspace-concurrency', '1', '--filter', '@rota-ready/web', 'e2e:isolated']],
      [['pnpm', '--filter', '@rota-ready/web', 'exec', 'env', 'X=1', 'playwright', 'test']],
    ])('refuses the whole suite: %j', (command) => {
      const { status, stdout, stderr } = runToTheEnd(...command);
      expect([status, stdout, stderr]).toEqual([126, '', refusal]);
    });

    it.each([
      [[...journey, 'rota-days.e2e.ts']],
      [[...journey, 'e2e/rota-days.e2e.ts:12', '--workers=2']],
      [[...journey, '--workers', '2', 'rota-days']],
      [['playwright', 'test', 'a-new-file.e2e.ts']],
      [[...journey, '--grep', 'Owner']],
      [[...journey, '-gOwner']],
      [[...journey, '--test-list', 'failing.txt']],
      [[...journey, '-j2', 'rota-days.e2e.ts']],
      [[...journey, 'rota-days.e2e']],
      [[...journey, 'phone-.*']],
      [[...journey, 'phone-dialogs/back-button']],
      [[...journey, 'e2e/phone-dialogs/']],
      [[...journey, 'e2e/[^/]+$']],
      [[...journey, '--headed', 'rota-days']],
      [['pnpm', '--filter', '@rota-ready/web', 'screens']],
      [['pnpm', 'screenshots']],
      [['playwright', 'test', '-c', 'playwright.screens.config.ts']],
      [['pnpm', 'test']],
      [['pnpm', '--version']],
      [['pnpm', '--filter', '@rota-ready/web', 'exec', 'vitest', 'run', 'e2e']],
    ])('runs what is not the whole suite: %j', (command) => {
      const { status, stdout } = runToTheEnd(...command);
      expect([status, stdout]).toEqual([0, `ran ${command.slice(1).join(' ')}\n`]);
    });

    it('makes prove-red report that nothing ran, not a red test', () => {
      const target = path.join(root, 'limit.ts');
      writeFileSync(target, 'limit = 5');
      const proveRed = path.join(import.meta.dirname, 'prove-red.sh');
      const { status } = spawnSync(proveRed, [target, '5', '6', '--', script, ...journey], { env, timeout: 5000 });
      expect(status).toBe(2);
    });

    it('runs the whole suite with --full', () => {
      const { status, stdout } = runToTheEnd('--full', ...journey);
      expect([status, stdout]).toEqual([0, 'ran --filter @rota-ready/web e2e:isolated\n']);
    });

    it('runs the whole suite inside a run that asked for it', () => {
      const { status, stdout } = runToTheEnd('--full', script, ...journey);
      expect([status, stdout]).toEqual([0, 'ran --filter @rota-ready/web e2e:isolated\n']);
    });
  });

  describe('when heavy tests are running', () => {
    let first;

    beforeEach(async () => {
      first = await startRun();
      writeFileSync(path.join(root, 'pnpm'), '#!/bin/sh\necho reviewed\n');
      chmodSync(path.join(root, 'pnpm'), 0o755);
      writeFileSync(path.join(root, 'brief.json'), '{}');
      env.PATH = `${root}${path.delimiter}${env.PATH}`;
    });

    afterEach(() => {
      first.kill();
    });

    it('starts a browser review', () => {
      const { stdout } = runToTheEnd('--browser-review', 'echo', 'reviewed');
      expect(stdout).toBe('reviewed\n');
    });

    it('starts browser-review.sh', () => {
      const browserReview = path.join(import.meta.dirname, 'browser-review.sh');
      const { stdout } = spawnSync(browserReview, ['brief.json', 'out'], {
        cwd: root,
        encoding: 'utf8',
        env,
        timeout: 5000,
      });
      expect(stdout).toBe('reviewed\n');
    });
  });

  describe('when a browser review is running', () => {
    let first;

    beforeEach(async () => {
      first = await startRun('--browser-review');
    });

    afterEach(() => {
      first.kill();
    });

    it('starts heavy tests', () => {
      expect(runToTheEnd('echo', 'tested').stdout).toBe('tested\n');
    });
  });

  describe('when a browser review is going and another starts', () => {
    let first;
    let second;
    let message;

    beforeEach(async () => {
      const untilToldToEnd = 'echo started; until [ -e "$GO" ]; do sleep 0.05; done; echo first ended >> $LOG';
      first = spawn(script, ['--browser-review', 'sh', '-c', untilToldToEnd], { env });
      await once(first.stdout, 'data');
      second = spawn(script, ['--browser-review', 'sh', '-c', 'echo second ran >> $LOG'], { env });
      [message] = await once(second.stderr, 'data');
    });

    afterEach(() => {
      first.kill();
      second.kill();
    });

    it('says it is waiting', () => {
      expect(String(message)).toBe('Waiting for another browser review to finish.\n');
    });

    it('runs once the first ends', async () => {
      writeFileSync(env.GO, '');
      await once(second, 'close');
      expect(readFileSync(env.LOG, 'utf8')).toBe('first ended\nsecond ran\n');
    });
  });

  describe('when another run is going', () => {
    let first;
    let second;
    let message;

    beforeEach(async () => {
      const untilToldToEnd =
        'trap "sleep 0.5; echo first stopped >> $LOG; exit 1" TERM; echo started; ' +
        'until [ -e "$GO" ]; do sleep 0.05; done; echo first ended >> $LOG';
      first = spawn(script, ['sh', '-c', untilToldToEnd], { env });
      await once(first.stdout, 'data');
      second = spawn(script, ['sh', '-c', 'echo second ran >> $LOG'], { env });
      [message] = await once(second.stderr, 'data');
    });

    afterEach(() => {
      first.kill();
      second.kill();
    });

    it('says it is waiting', () => {
      expect(String(message)).toBe("Waiting for another checkout's heavy tests to finish.\n");
    });

    it('runs once the first ends', async () => {
      writeFileSync(env.GO, '');
      await once(second, 'close');
      expect(readFileSync(env.LOG, 'utf8')).toBe('first ended\nsecond ran\n');
    });

    it('runs only after a stopped first run has stopped its command', async () => {
      first.kill('SIGTERM');
      await once(second, 'close');
      expect(readFileSync(env.LOG, 'utf8')).toBe('first stopped\nsecond ran\n');
    });
  });
});
