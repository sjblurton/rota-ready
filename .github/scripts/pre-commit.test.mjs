import { spawnSync } from 'node:child_process';
import {
  chmodSync,
  copyFileSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  renameSync,
  rmSync,
  symlinkSync,
  writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

const root = path.join(import.meta.dirname, '../..');
const eslintConfig = `import { execFileSync } from 'node:child_process';
import { existsSync } from 'node:fs';

const duringLint = {
  create() {
    if (existsSync('during-lint.sh')) {
      execFileSync('sh', ['during-lint.sh']);
    }
    return {};
  },
};

export default [
  { ignores: ['vendored/**', 'eslint.config.js'] },
  { plugins: { test: { rules: { 'during-lint': duringLint } } } },
  { rules: { 'test/during-lint': 'error', 'no-unused-vars': 'error', 'no-console': 'warn' } },
];
`;
const clean = 'export const limit = 5;\n';
const unused = 'const unused = 5;\n';

describe('pre-commit hook', { timeout: 30_000 }, () => {
  let checkout;

  function git(...gitArguments) {
    return spawnSync('git', gitArguments, { cwd: checkout, encoding: 'utf8' });
  }

  function write(file, content) {
    mkdirSync(path.dirname(path.join(checkout, file)), { recursive: true });
    writeFileSync(path.join(checkout, file), content);
  }

  function read(file) {
    return readFileSync(path.join(checkout, file), 'utf8');
  }

  function commit(files) {
    for (const [file, content] of Object.entries(files)) {
      write(file, content);
      git('add', '--', file);
    }
    return git('commit', '-m', 'work');
  }

  beforeEach(() => {
    checkout = mkdtempSync(path.join(tmpdir(), 'pre-commit-'));
    git('init', '-q', '-b', 'main');
    git('config', 'user.name', 'Someone');
    git('config', 'user.email', 'someone@example.com');
    symlinkSync(path.join(root, 'node_modules'), path.join(checkout, 'node_modules'));
    write('package.json', '{ "type": "module" }\n');
    write('eslint.config.js', eslintConfig);
    mkdirSync(path.join(checkout, '.husky'));
    copyFileSync(path.join(root, '.husky/pre-commit'), path.join(checkout, '.husky/pre-commit'));
    write('hooks/pre-commit', '#!/bin/sh\nPATH="$PWD/node_modules/.bin:$PATH" exec sh -e .husky/pre-commit\n');
    chmodSync(path.join(checkout, 'hooks/pre-commit'), 0o755);
    git('config', 'core.hooksPath', 'hooks');
    git('commit', '-q', '--allow-empty', '-m', 'first');
  });

  afterEach(() => {
    rmSync(checkout, { recursive: true, force: true });
  });

  describe.each([
    ['a lint error', unused, 'no-unused-vars'],
    ['a lint warning', `${clean}console.log(limit);\n`, 'no-console'],
  ])('when a staged file has %s', (_problem, content, rule) => {
    let refusal;

    beforeEach(() => {
      refusal = commit({ 'a folder/limit [$(x)].js': content });
    });

    it('refuses the commit', () => {
      expect(refusal.status).toBe(1);
    });

    it('names the rule', () => {
      expect(refusal.stdout + refusal.stderr).toContain(rule);
    });

    describe('when the file is fixed', () => {
      it('commits', () => {
        expect(commit({ 'a folder/limit [$(x)].js': clean }).status).toBe(0);
      });
    });
  });

  describe.each([
    ['deleted', 'limit.js', (file) => rmSync(file)],
    ['moved', 'limit.js', (file) => renameSync(file, `${file}.moved`)],
    ['deleted and its name is also a pattern', '[ab].js', (file) => rmSync(file)],
  ])('when a staged file is %s before the commit', (_change, file, change) => {
    beforeEach(() => {
      write(file, clean);
      git('add', '--', file);
      change(path.join(checkout, file));
      write('a.js', unused);
    });

    it('commits', () => {
      expect(git('commit', '-m', 'work').status).toBe(0);
    });

    describe('when another staged file has a lint error', () => {
      let refusal;

      beforeEach(() => {
        refusal = commit({ 'other.js': unused });
      });

      it('refuses the commit', () => {
        expect(refusal.status).toBe(1);
      });

      it('names that file', () => {
        expect(refusal.stdout + refusal.stderr).toContain('other.js');
      });
    });
  });

  describe.each([
    ['ESLint ignores the staged file', 'vendored/limit.js', unused],
    ['nothing staged is lintable', 'docs/limit.md', '# Limit\n'],
  ])('when %s', (_situation, file, content) => {
    it('commits', () => {
      expect(commit({ [file]: content }).status).toBe(0);
    });
  });

  describe.each([
    ['passes', clean, 0],
    ['fails', unused, 1],
  ])('when a partly staged file %s lint', (_outcome, staged, status) => {
    const onDisk = `${staged}export const later = 1;\n`;
    let result;

    beforeEach(() => {
      write('limit.js', staged);
      git('add', 'limit.js');
      write('limit.js', onDisk);
      write('during-lint.sh', 'cp limit.js seen-by-lint\n');
      result = git('commit', '-m', 'work');
    });

    it(`exits ${status}`, () => {
      expect(result.status).toBe(status);
    });

    it('keeps the unstaged change', () => {
      expect(read('limit.js')).toBe(onDisk);
    });

    it('never takes the unstaged change off the disk', () => {
      expect(read('seen-by-lint')).toBe(onDisk);
    });
  });

  describe.each([
    ['refused', unused, 1],
    ['accepted', clean, 0],
  ])('when another tracked file is edited while lint runs on a commit that is %s', (_outcome, content, status) => {
    let result;

    beforeEach(() => {
      commit({ 'notes.md': 'saved\n' });
      write('during-lint.sh', 'echo "saved during lint" >> notes.md\n');
      result = commit({ 'limit.js': content });
    });

    it(`exits ${status}`, () => {
      expect(result.status).toBe(status);
    });

    it('keeps the edit', () => {
      expect(read('notes.md')).toBe('saved\nsaved during lint\n');
    });

    it('leaves the edit out of the commit and the index', () => {
      expect(git('show', 'HEAD:notes.md').stdout + git('show', ':notes.md').stdout).toBe('saved\nsaved\n');
    });
  });

  describe.each([
    ['passes', clean],
    ['fails', unused],
  ])('when the user has a stash and the commit %s lint', (_outcome, content) => {
    let before;

    beforeEach(() => {
      commit({ 'notes.md': 'saved\n' });
      write('notes.md', 'stashed\n');
      git('stash', 'push', '-q', '-m', 'mine');
      before = git('stash', 'list').stdout;
      write('during-lint.sh', 'git stash list > stashes-during-lint\n');
      commit({ 'limit.js': content });
    });

    it('adds no stash while lint runs', () => {
      expect(read('stashes-during-lint')).toBe(before);
    });

    it('leaves the stash list as it was', () => {
      expect(git('stash', 'list').stdout).toBe(before);
    });
  });

  describe('when committing a merge after a conflict', () => {
    beforeEach(() => {
      git('switch', '-q', '-c', 'other');
      commit({ 'notes.js': clean });
      write('theirs.js', unused);
      git('add', 'theirs.js');
      git('commit', '-q', '--no-verify', '-m', 'lint problem on the other side');
      git('switch', '-q', 'main');
      commit({ 'notes.js': 'export const limit = 6;\n' });
      git('merge', 'other');
    });

    it('leaves a file only the merged-in side changed to CI', () => {
      expect(commit({ 'notes.js': clean }).status).toBe(0);
    });

    it('lints the resolved conflict', () => {
      expect(commit({ 'notes.js': unused }).status).toBe(1);
    });
  });
});
