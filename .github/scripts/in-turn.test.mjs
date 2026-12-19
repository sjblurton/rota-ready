import { spawn, spawnSync } from 'node:child_process';
import { once } from 'node:events';
import { mkdtempSync, rmSync } from 'node:fs';
import { availableParallelism, tmpdir } from 'node:os';
import path from 'node:path';
import process from 'node:process';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

const script = path.join(import.meta.dirname, 'in-turn.sh');

describe('in-turn', () => {
  let root;
  let env;

  beforeEach(() => {
    root = mkdtempSync(path.join(tmpdir(), 'in-turn-'));
    env = { ...process.env, XDG_RUNTIME_DIR: root };
  });

  afterEach(() => {
    rmSync(root, { recursive: true, force: true });
  });

  it("exits with the command's exit code", () => {
    const { status } = spawnSync(script, ['sh', '-c', 'exit 7'], { env });
    expect(status).toBe(7);
  });

  it.runIf(availableParallelism() > 2)('leaves two processor threads free', () => {
    const { stdout } = spawnSync(script, ['nproc'], { encoding: 'utf8', env });
    expect(Number(stdout)).toBe(availableParallelism() - 2);
  });

  it('refuses to run without a command', () => {
    const { status, stderr } = spawnSync(script, [], { encoding: 'utf8', env });
    expect([status, stderr]).toEqual([2, 'Usage: pnpm in-turn <command> [<argument>...]\n']);
  });

  describe('when another run has the lock', () => {
    let first;
    let second;
    let finished;

    beforeEach(async () => {
      finished = [];
      first = spawn(script, ['sh', '-c', 'echo started; read line'], { env });
      first.on('close', () => finished.push('first'));
      await once(first.stdout, 'data');
      second = spawn(script, ['echo', 'second ran'], { env });
      second.stdout.on('data', () => finished.push('second'));
    });

    afterEach(() => {
      first.kill();
      second.kill();
    });

    it('says it is waiting, and runs only after the first ends', async () => {
      const [message] = await once(second.stderr, 'data');
      first.stdin.end('\n');
      await once(second, 'close');
      expect([String(message), finished]).toEqual([
        "Waiting for another checkout's heavy tests to finish.\n",
        ['first', 'second'],
      ]);
    });
  });
});
