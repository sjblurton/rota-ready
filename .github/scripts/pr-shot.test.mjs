import { spawn, spawnSync } from 'node:child_process';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

const script = path.join(import.meta.dirname, 'pr-shot.sh');

function git(cwd, ...gitArguments) {
  const result = spawnSync('git', gitArguments, { cwd, encoding: 'utf8' });
  if (result.status !== 0) {
    throw new Error(result.stderr);
  }
  return result.stdout.trim();
}

function prShot(cwd, scriptArguments) {
  return spawnSync(script, scriptArguments, { cwd, encoding: 'utf8' });
}

function prShotAsync(cwd, scriptArguments) {
  return new Promise((resolve) => {
    const child = spawn(script, scriptArguments, { cwd });
    let stdout = '';
    child.stdout.on('data', (chunk) => (stdout += chunk));
    child.on('close', (status) => resolve({ status, stdout }));
  });
}

function png(directory, name, content) {
  const file = path.join(directory, name);
  writeFileSync(file, content);
  return file;
}

describe('pr-shot', () => {
  let root;
  let origin;
  let clones;

  function clone(name) {
    const directory = path.join(root, name);
    git(root, 'clone', '-q', origin, directory);
    git(directory, 'config', 'user.email', 'agent@example.com');
    git(directory, 'config', 'user.name', 'Agent');
    return directory;
  }

  function filesOnScreenshotsBranch() {
    return git(origin, 'ls-tree', '-r', '--name-only', 'pr-screenshots').split('\n');
  }

  beforeEach(() => {
    root = mkdtempSync(path.join(tmpdir(), 'pr-shot-'));
    origin = path.join(root, 'rota-ready.git');
    git(root, 'init', '-q', '--bare', origin);
    clones = [clone('one'), clone('two')];
  });

  afterEach(() => {
    rmSync(root, { recursive: true, force: true });
  });

  describe('when the remote has no pr-screenshots branch', () => {
    let result;

    beforeEach(() => {
      result = prShot(clones[0], ['12', png(root, 'after.png', 'a')]);
    });

    it('exits 0', () => {
      expect(result.status).toBe(0);
    });

    it('creates the branch with a README saying it is never deleted', () => {
      expect(git(origin, 'show', 'pr-screenshots:README.md')).toContain('Never delete this branch');
    });

    it('starts from a single root commit', () => {
      expect(git(origin, 'rev-list', '--count', 'pr-screenshots')).toBe('1');
    });

    it('prints an image line pinned to the pushed commit', () => {
      const commit = git(origin, 'rev-parse', 'pr-screenshots');
      expect(result.stdout.trim()).toBe(
        `![after](https://raw.githubusercontent.com/${path.basename(root)}/rota-ready/${commit}/12/after.png)`,
      );
    });

    it('leaves the working clone untouched', () => {
      expect([git(clones[0], 'status', '--porcelain'), git(clones[0], 'branch', '--list')]).toEqual(['', '']);
    });
  });

  describe('when a PR gets two images', () => {
    let result;

    beforeEach(() => {
      result = prShot(clones[0], ['12', png(root, 'before.png', 'b'), png(root, 'after.png', 'a')]);
    });

    it('prints a line per image', () => {
      expect(result.stdout.trim().split('\n')).toHaveLength(2);
    });

    it('stores both under the PR folder', () => {
      expect(filesOnScreenshotsBranch()).toEqual(['12/after.png', '12/before.png', 'README.md']);
    });
  });

  describe('when two runs push at once', () => {
    let results;

    beforeEach(async () => {
      results = await Promise.all(
        ['one', 'two', 'three', 'four'].map((name, index) =>
          prShotAsync(clones[index % 2], ['7', png(root, `${name}.png`, name)]),
        ),
      );
    });

    it('exits 0 for every run', () => {
      expect(results.map((r) => r.status)).toEqual([0, 0, 0, 0]);
    });

    it('keeps every image on the branch', () => {
      expect(filesOnScreenshotsBranch()).toEqual(['7/four.png', '7/one.png', '7/three.png', '7/two.png', 'README.md']);
    });

    it('keeps every printed link readable at its pinned commit', () => {
      const links = results.map((r) => r.stdout.match(/\/([0-9a-f]{40})\/(7\/\w+\.png)\)/));
      expect(links.map((m) => git(origin, 'cat-file', '-t', `${m[1]}:${m[2]}`))).toEqual([
        'blob',
        'blob',
        'blob',
        'blob',
      ]);
    });
  });

  describe('when a PR gets a GIF', () => {
    let result;

    beforeEach(() => {
      result = prShot(clones[0], ['12', png(root, 'add-staff.gif', 'g')]);
    });

    it('prints an image line for it', () => {
      const commit = git(origin, 'rev-parse', 'pr-screenshots');
      expect(result.stdout.trim()).toBe(
        `![add-staff](https://raw.githubusercontent.com/${path.basename(root)}/rota-ready/${commit}/12/add-staff.gif)`,
      );
    });
  });

  describe('when a picture has its ending in capitals', () => {
    beforeEach(() => {
      prShot(clones[0], ['12', png(root, 'RING.PNG', 'r')]);
    });

    it('posts it under its own name', () => {
      expect(filesOnScreenshotsBranch()).toContain('12/RING.PNG');
    });
  });

  describe('when a file is not a png or a gif', () => {
    let result;

    beforeEach(() => {
      result = prShot(clones[0], ['12', png(root, 'notes.txt', 'x')]);
    });

    it('exits 2 and pushes nothing', () => {
      expect([result.status, git(origin, 'branch', '--list', 'pr-screenshots')]).toEqual([2, '']);
    });
  });
});
