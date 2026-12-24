import { spawnSync } from 'node:child_process';
import {
  chmodSync,
  copyFileSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  symlinkSync,
  writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

const root = path.join(import.meta.dirname, '../..');
const eslintConfig = `export default [
  { ignores: ['vendored/**'] },
  { rules: { 'no-unused-vars': 'error', 'no-console': 'warn' } },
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
    copyFileSync(path.join(root, 'lint-staged.config.js'), path.join(checkout, 'lint-staged.config.js'));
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
      refusal = commit({ 'a folder/limit $(x).js': content });
    });

    it('refuses the commit', () => {
      expect(refusal.status).toBe(1);
    });

    it('names the rule', () => {
      expect(refusal.stdout + refusal.stderr).toContain(rule);
    });

    describe('when the file is fixed', () => {
      it('commits', () => {
        expect(commit({ 'a folder/limit $(x).js': clean }).status).toBe(0);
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
    let result;

    beforeEach(() => {
      write('limit.js', staged);
      git('add', 'limit.js');
      write('limit.js', `${staged}const later = 1;\n`);
      result = git('commit', '-m', 'work');
    });

    it(`exits ${status}`, () => {
      expect(result.status).toBe(status);
    });

    it('keeps the unstaged change', () => {
      expect(readFileSync(path.join(checkout, 'limit.js'), 'utf8')).toBe(`${staged}const later = 1;\n`);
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
