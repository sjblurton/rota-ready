import { spawn, spawnSync } from 'node:child_process';
import { once } from 'node:events';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { availableParallelism, tmpdir } from 'node:os';
import path from 'node:path';
import process from 'node:process';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

const script = path.join(import.meta.dirname, 'in-turn.sh');

describe('in-turn', () => {
  let root;
  let env;

  function runToTheEnd(...command) {
    return spawnSync(script, command, { encoding: 'utf8', env, timeout: 5_000 });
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

  it('runs a command that uses in-turn itself', () => {
    const { status, stdout } = runToTheEnd(script, 'echo', 'inner ran');
    expect([status, stdout]).toEqual([0, 'inner ran\n']);
  });

  it('refuses to run without a command', () => {
    const { status, stderr } = runToTheEnd();
    expect([status, stderr]).toEqual([2, 'Usage: pnpm in-turn <command> [<argument>...]\n']);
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

    it('says it is waiting, and runs once the first ends', async () => {
      writeFileSync(env.GO, '');
      await once(second, 'close');
      expect([String(message), readFileSync(env.LOG, 'utf8')]).toEqual([
        "Waiting for another checkout's heavy tests to finish.\n",
        'first ended\nsecond ran\n',
      ]);
    });

    it('runs only after a stopped first run has stopped its command', async () => {
      first.kill('SIGTERM');
      await once(second, 'close');
      expect(readFileSync(env.LOG, 'utf8')).toBe('first stopped\nsecond ran\n');
    });
  });
});
