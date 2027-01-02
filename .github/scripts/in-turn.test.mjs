import { spawn, spawnSync } from 'node:child_process';
import { once } from 'node:events';
import { chmodSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { availableParallelism, tmpdir } from 'node:os';
import path from 'node:path';
import process from 'node:process';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

const script = path.join(import.meta.dirname, 'in-turn.sh');

async function waitingMessage(run) {
  let message = '';
  while (!/\n {2}.*\n/.test(message)) {
    const [chunk] = await once(run.stderr, 'data');
    message += String(chunk);
  }
  return message;
}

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
    expect(runToTheEnd().status).toBe(2);
  });

  it('says how to use it when it has no command', () => {
    expect(runToTheEnd().stderr).toBe(
      'Usage: pnpm in-turn [--full] [--timeout <duration>] <command> [<argument>...]\n',
    );
  });

  it("says which time limit it can't read", () => {
    expect(runToTheEnd('--timeout', '10min', 'true').stderr).toBe(
      "in-turn: --timeout can't read '10min'. Give seconds, such as 90, or minutes as 10m.\n",
    );
  });

  it('refuses a time limit without a command', () => {
    expect(runToTheEnd('--timeout', '10').status).toBe(2);
  });

  it('stops a command that runs past its time limit', () => {
    expect(runToTheEnd('--timeout', '0.2', 'sleep', '3').status).toBe(124);
  });

  it('stops a command that runs past its time limit inside another in-turn', () => {
    expect(runToTheEnd(script, '--timeout', '0.2', 'sleep', '3').status).toBe(124);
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

    it("refuses a time limit it can't read without waiting its turn", () => {
      expect(runToTheEnd('--timeout', '10min', 'true').status).toBe(126);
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
      message = await waitingMessage(second);
    });

    afterEach(() => {
      first.kill();
      second.kill();
    });

    it('says it is waiting', () => {
      expect(message).toMatch(/^Waiting for another browser review to finish\.\n/);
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
      message = await waitingMessage(second);
    });

    afterEach(() => {
      first.kill();
      second.kill();
    });

    it('says it is waiting', () => {
      expect(message).toMatch(/^Waiting for another checkout's heavy tests to finish\.\n/);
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

  describe('when a run waits', () => {
    let folder;
    let first;
    let second;
    let message;

    beforeEach(() => {
      folder = path.join(root, 'other-checkout');
      mkdirSync(folder);
      writeFileSync(path.join(folder, 'hold.sh'), 'echo started; until [ -e "$GO" ]; do sleep 0.05; done\n');
    });

    afterEach(() => {
      first.kill();
      second.kill();
    });

    describe('when this script holds the queue', () => {
      beforeEach(async () => {
        first = spawn(script, ['sh', 'hold.sh'], { cwd: folder, env });
        await once(first.stdout, 'data');
        writeFileSync(path.join(root, 'rota-ready-heavy-tests.lock.since'), `${first.pid} 01:02:03\n`);
        second = spawn(script, ['true'], { env });
        message = await waitingMessage(second);
      });

      it('names the folder that holds it', () => {
        expect(message).toContain(`\nHeld by ${folder}, `);
      });

      it('says which command holds it', () => {
        expect(message).toContain('\n  sh hold.sh\n');
      });

      it('says when the holder started running', () => {
        expect(message).toContain(', running since 01:02:03:\n');
      });
    });

    describe('when an older copy of the script holds the queue', () => {
      let holderStarted;

      beforeEach(async () => {
        writeFileSync(path.join(root, 'rota-ready-heavy-tests.lock.since'), '1 00:00:00\n');
        const asItWas = 'exec {lock}>"$XDG_RUNTIME_DIR/rota-ready-heavy-tests.lock"; flock "$lock"; exec sh hold.sh';
        first = spawn('bash', ['-c', asItWas], { cwd: folder, env });
        await once(first.stdout, 'data');
        const startOfHolder = 'date -d "$(ps -o lstart= -p "$0")" +%H:%M:%S';
        holderStarted = spawnSync('sh', ['-c', startOfHolder, String(first.pid)], { encoding: 'utf8' }).stdout.trim();
        // Long enough that the holder's start can't be mistaken for the time now.
        await new Promise((resolve) => setTimeout(resolve, 2000));
        second = spawn(script, ['true'], { env });
        message = await waitingMessage(second);
      });

      it('names the folder that holds it', () => {
        expect(message).toContain(`\nHeld by ${folder}, `);
      });

      it('says which command holds it', () => {
        expect(message).toContain('\n  sh hold.sh\n');
      });

      it('says when the holder joined the queue', () => {
        expect(message).toContain(`, in the queue since ${holderStarted}:\n`);
      });
    });

    describe('when the wait is longer than its time limit', () => {
      beforeEach(async () => {
        first = spawn(script, ['sh', 'hold.sh'], { cwd: folder, env });
        await once(first.stdout, 'data');
        second = spawn(script, ['--timeout', '0.5', 'sh', '-c', 'echo second ran > $LOG'], { env });
        await waitingMessage(second);
        await new Promise((resolve) => setTimeout(resolve, 1000));
        writeFileSync(env.GO, '');
        await once(second, 'close');
      });

      it('still runs its command', () => {
        expect(readFileSync(env.LOG, 'utf8')).toBe('second ran\n');
      });
    });
  });
});
