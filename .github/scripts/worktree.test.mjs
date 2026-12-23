import { spawnSync } from 'node:child_process';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

const script = path.join(import.meta.dirname, 'worktree.sh');

function git(cwd, ...gitArguments) {
  return spawnSync('git', gitArguments, { cwd, encoding: 'utf8' });
}

describe('worktree --done', () => {
  let root;
  let checkout;
  let worktree;

  function done() {
    return spawnSync(script, ['--done', worktree], { cwd: checkout, encoding: 'utf8' });
  }

  beforeEach(() => {
    root = mkdtempSync(path.join(tmpdir(), 'worktree-'));
    checkout = path.join(root, 'checkout');
    worktree = path.join(root, 'ticket');
    git(root, 'init', '-q', '--bare', 'origin.git');
    git(root, 'init', '-q', 'checkout');
    git(checkout, 'config', 'user.name', 'Someone');
    git(checkout, 'config', 'user.email', 'someone@example.com');
    git(checkout, 'remote', 'add', 'origin', path.join(root, 'origin.git'));
    git(checkout, 'commit', '-q', '--allow-empty', '-m', 'first');
    git(checkout, 'push', '-q', 'origin', 'HEAD:refs/heads/main');
    git(checkout, 'worktree', 'add', '-q', '--detach', worktree);
  });

  afterEach(() => {
    rmSync(root, { recursive: true, force: true });
  });

  describe('when the worktree has a commit no remote branch holds', () => {
    let refusal;

    beforeEach(() => {
      git(worktree, 'commit', '-q', '--allow-empty', '-m', 'work');
      refusal = done();
    });

    it('refuses to remove it', () => {
      expect(refusal.status).toBe(1);
    });

    describe('when the hinted push is run for a new branch', () => {
      let push;

      beforeEach(() => {
        const [, hint] = refusal.stderr.match(/`(git push [^`]+)`/);
        push = spawnSync('sh', ['-c', hint.replace('<branch>', 'feat/new')], { cwd: worktree, encoding: 'utf8' });
      });

      it('pushes the commit', () => {
        expect(push.status).toBe(0);
      });

      it('lets the worktree be removed', () => {
        expect(done().status).toBe(0);
      });
    });
  });
});
