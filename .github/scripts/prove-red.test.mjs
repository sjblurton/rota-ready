import { spawn, spawnSync } from 'node:child_process';
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import process from 'node:process';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const script = path.join(import.meta.dirname, 'prove-red.sh');
const original = 'export const limit = 5;\nexport const label = "five";\n\n';

function proveRed(scriptArguments) {
  return spawnSync(script, scriptArguments, { encoding: 'utf8' });
}

describe('prove-red', () => {
  let root;
  let target;
  let seen;

  beforeEach(() => {
    root = mkdtempSync(path.join(tmpdir(), 'prove-red-'));
    target = path.join(root, 'limit.ts');
    seen = path.join(root, 'seen.ts');
    writeFileSync(target, original);
  });

  afterEach(() => {
    rmSync(root, { recursive: true, force: true });
  });

  describe('when the test command fails with the break in place', () => {
    let result;

    beforeEach(() => {
      result = proveRed([target, 'limit = 5', 'limit = 6', '--', 'sh', '-c', `cp "$0" "$1"; exit 1`, target, seen]);
    });

    it('runs the command against the broken file', () => {
      expect(readFileSync(seen, 'utf8')).toBe(original.replace('limit = 5', 'limit = 6'));
    });

    it('reports red', () => {
      expect(result.stderr).toContain('RED');
    });

    it('exits 0', () => {
      expect(result.status).toBe(0);
    });

    it('restores the file byte for byte', () => {
      expect(readFileSync(target, 'utf8')).toBe(original);
    });
  });

  describe('when the test command passes with the break in place', () => {
    let result;

    beforeEach(() => {
      result = proveRed([target, 'limit = 5', 'limit = 6', '--', 'true']);
    });

    it('reports green', () => {
      expect(result.stderr).toContain('GREEN');
    });

    it('exits 1', () => {
      expect(result.status).toBe(1);
    });

    it('restores the file', () => {
      expect(readFileSync(target, 'utf8')).toBe(original);
    });
  });

  describe.each([
    ['ran out of time', 124],
    ['was killed', 137],
  ])('when the test command %s', (_situation, exitCode) => {
    let result;

    beforeEach(() => {
      result = proveRed([target, 'limit = 5', 'limit = 6', '--', 'sh', '-c', `exit ${exitCode}`]);
    });

    it('says it was cut short, not red', () => {
      expect(result.stderr).toContain(`prove-red: the command was cut short (exit ${exitCode})`);
    });

    it('exits 2', () => {
      expect(result.status).toBe(2);
    });
  });

  describe.each([
    ['occurs twice', 'export const'],
    ['is missing', 'limit = 7'],
  ])('when <old> %s', (_situation, old) => {
    let result;

    beforeEach(() => {
      result = proveRed([target, old, 'broken', '--', 'touch', seen]);
    });

    it('exits 2', () => {
      expect(result.status).toBe(2);
    });

    it('says <old> must occur exactly once', () => {
      expect(result.stderr).toContain('must occur exactly once');
    });

    it('never runs the command', () => {
      expect(existsSync(seen)).toBe(false);
    });

    it('leaves the file as it was', () => {
      expect(readFileSync(target, 'utf8')).toBe(original);
    });
  });

  describe('when <new> holds characters bash treats as a pattern', () => {
    beforeEach(() => {
      proveRed([target, '"five"', String.raw`"&\&*"`, '--', 'cp', target, seen]);
    });

    it('puts <new> in literally', () => {
      expect(readFileSync(seen, 'utf8')).toBe(original.replace('"five"', String.raw`"&\&*"`));
    });
  });

  describe('when the test command crashes', () => {
    let result;

    beforeEach(() => {
      result = proveRed([target, 'limit = 5', 'limit = 6', '--', 'sh', '-c', 'kill -SEGV $$']);
    });

    it('reports red with the crash status', () => {
      expect(result.stderr).toContain('RED. The command failed (exit 139)');
    });

    it('restores the file', () => {
      expect(readFileSync(target, 'utf8')).toBe(original);
    });
  });

  describe('when the test command cannot start', () => {
    let result;

    beforeEach(() => {
      result = proveRed([target, 'limit = 5', 'limit = 6', '--', path.join(root, 'no-such-command')]);
    });

    it('exits 2 rather than reporting red', () => {
      expect(result.status).toBe(2);
    });

    it('restores the file', () => {
      expect(readFileSync(target, 'utf8')).toBe(original);
    });
  });

  describe.each([
    ['the user presses Ctrl-C', 'SIGINT', 130, 'group'],
    ['the run is stopped', 'SIGTERM', 143, 'group'],
    ['the script alone is stopped', 'SIGTERM', 143, 'script'],
    ['the terminal closes', 'SIGHUP', null, 'group'],
  ])('when %s while the test command runs', (_situation, signal, expectedExitCode, receiver) => {
    let exitCode;
    let fileWhileRunning;

    beforeEach(async () => {
      const started = path.join(root, 'started');
      const child = spawn(
        script,
        [target, 'limit = 5', 'limit = 6', '--', 'sh', '-c', 'touch "$0"; sleep 30', started],
        { detached: true, stdio: 'ignore' },
      );
      const exited = new Promise((resolve) => child.on('exit', (code) => resolve(code)));
      await vi.waitFor(() => expect(existsSync(started)).toBe(true), { timeout: 5000, interval: 20 });
      fileWhileRunning = readFileSync(target, 'utf8');
      process.kill(receiver === 'group' ? -child.pid : child.pid, signal);
      exitCode = await exited;
    });

    it('had the break in place while the command ran', () => {
      expect(fileWhileRunning).toContain('limit = 6');
    });

    it(`exits ${expectedExitCode ?? 'by the signal'}`, () => {
      expect(exitCode).toBe(expectedExitCode);
    });

    it('restores the file', () => {
      expect(readFileSync(target, 'utf8')).toBe(original);
    });
  });

  describe('when the command is missing its -- separator', () => {
    let result;

    beforeEach(() => {
      result = proveRed([target, 'limit = 5', 'limit = 6', 'true']);
    });

    it('exits 2', () => {
      expect(result.status).toBe(2);
    });

    it('prints the usage', () => {
      expect(result.stderr).toContain('Usage:');
    });
  });
});
