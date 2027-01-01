import { execFileSync, spawnSync } from 'node:child_process';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

const hook = path.join(import.meta.dirname, 'guard-main-checkout.mjs');

function runHook(command, cwd) {
  return spawnSync('node', [hook], { input: JSON.stringify({ tool_input: { command }, cwd }), encoding: 'utf8' });
}

describe('when an agent runs git config in a worktree', () => {
  let root;
  let worktree;

  beforeEach(() => {
    root = mkdtempSync(path.join(tmpdir(), 'guard-hook-'));
    const clone = path.join(root, 'clone');
    worktree = path.join(root, 'wt');
    execFileSync('git', ['init', '-q', '-b', 'main', clone]);
    execFileSync('git', [
      '-C',
      clone,
      '-c',
      'user.name=Test',
      '-c',
      'user.email=test@example.com',
      'commit',
      '-q',
      '--allow-empty',
      '-m',
      'start',
    ]);
    execFileSync('git', ['-C', clone, 'worktree', 'add', '-q', '--detach', worktree]);
  });

  afterEach(() => {
    rmSync(root, { recursive: true, force: true });
  });

  describe.each([
    ['git config user.name Agent'],
    ['git config --unset user.name'],
    ['git config set user.name Agent'],
    ['git config --file .git/config user.name Agent'],
  ])('when it writes with `%s`', (command) => {
    let result;

    beforeEach(() => {
      result = runHook(command, worktree);
    });

    it('blocks the command', () => {
      expect(result.status).toBe(2);
    });
  });

  describe.each([
    ['git config --get user.name'],
    ['git config --list'],
    ['git config user.name'],
    ['git config get user.name'],
    ['git -c user.name=Agent commit --allow-empty -m one-off'],
  ])('when it only reads config, with `%s`', (command) => {
    let result;

    beforeEach(() => {
      result = runHook(command, worktree);
    });

    it('lets the command run', () => {
      expect(result.status).toBe(0);
    });
  });
});

describe('when an agent runs a command with quotes in a worktree', () => {
  let root;

  beforeEach(() => {
    root = mkdtempSync(path.join(tmpdir(), 'guard-hook-'));
    execFileSync('git', ['init', '-q', '-b', 'main', root]);
  });

  afterEach(() => {
    rmSync(root, { recursive: true, force: true });
  });

  describe.each([
    { shape: 'a quoted setting name', command: 'git config "user.name" Agent' },
    { shape: 'a quoted subcommand', command: "git 'config' user.name Agent" },
    {
      shape: 'a write after a backslash that single quotes keep',
      command: String.raw`echo 'a\'; git config user.name Agent`,
    },
    {
      shape: 'a write after double quotes that end in a backslash',
      command: String.raw`echo "a\\"; git config user.name Agent`,
    },
  ])('when it writes config with $shape', ({ command }) => {
    let result;

    beforeEach(() => {
      result = runHook(command, root);
    });

    it('blocks the command', () => {
      expect(result.status).toBe(2);
    });
  });

  describe.each([
    { shape: 'a write inside double quotes', command: 'echo "; git config user.name Agent"' },
    { shape: 'a write after an escaped double quote', command: String.raw`echo "a\"; git config user.name Agent"` },
    { shape: 'a write inside single quotes', command: "echo '; git config user.name Agent'" },
  ])('when it only prints $shape', ({ command }) => {
    let result;

    beforeEach(() => {
      result = runHook(command, root);
    });

    it('lets the command run', () => {
      expect(result.status).toBe(0);
    });
  });
});
