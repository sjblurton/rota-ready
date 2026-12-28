import { spawnSync } from 'node:child_process';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import process from 'node:process';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

const script = path.join(import.meta.dirname, 'check-suppressions.mjs');

const suppressions = (counts) =>
  JSON.stringify(Object.fromEntries(Object.entries(counts).map(([file, count]) => [file, { rule: { count } }])));

describe('check-suppressions', () => {
  let checkout;

  function git(...gitArguments) {
    return spawnSync('git', gitArguments, { cwd: checkout, encoding: 'utf8' });
  }

  function save(counts) {
    writeFileSync(path.join(checkout, 'eslint-suppressions.json'), suppressions(counts));
  }

  function check(environment = {}) {
    return spawnSync(process.execPath, [script, 'main'], {
      cwd: checkout,
      encoding: 'utf8',
      env: { ...process.env, ALLOW_NEW_SUPPRESSIONS: '', ...environment },
    });
  }

  function commit(counts) {
    save(counts);
    git('add', '.');
    git('commit', '-q', '-m', 'work');
  }

  function tidyMain() {
    git('switch', '-q', 'main');
    commit({ 'a.ts': 1, 'b.ts': 3 });
    git('switch', '-q', 'work');
  }

  beforeEach(() => {
    checkout = mkdtempSync(path.join(tmpdir(), 'check-suppressions-'));
    git('init', '-q', '-b', 'main');
    git('config', 'user.name', 'Someone');
    git('config', 'user.email', 'someone@example.com');
    save({ 'a.ts': 2, 'b.ts': 3 });
    git('add', '.');
    git('commit', '-q', '-m', 'main');
    git('switch', '-q', '-c', 'work');
  });

  afterEach(() => {
    rmSync(checkout, { recursive: true, force: true });
  });

  describe('when a count goes up', () => {
    let result;

    beforeEach(() => {
      save({ 'a.ts': 3, 'b.ts': 3 });
      result = check();
    });

    it('fails', () => {
      expect(result.status).toBe(1);
    });

    it('says which rule, and from what to what', () => {
      expect(result.stderr).toContain('allows 6 of rule, up from 5');
    });
  });

  describe.each([
    ['nothing changes', { 'a.ts': 2, 'b.ts': 3 }],
    ['a count goes down', { 'a.ts': 1, 'b.ts': 3 }],
    ['a file is renamed', { 'c.ts': 2, 'b.ts': 3 }],
  ])('when %s', (_situation, counts) => {
    it('passes', () => {
      save(counts);

      expect(check().status).toBe(0);
    });
  });

  describe.each([
    ['main has been tidied since the branch started', () => tidyMain()],
    [
      "main has been tidied and HEAD is GitHub's merge of the branch into it",
      () => {
        commit({ 'a.ts': 2, 'b.ts': 2 });
        tidyMain();
        git('switch', '-q', '-c', 'merge', 'main');
        git('merge', '-q', '--no-edit', '-X', 'theirs', 'work');
      },
    ],
    [
      'an old run is repeated after main was tidied past its merge commit',
      () => {
        commit({ 'a.ts': 2, 'b.ts': 3, 'c.ts': 1 });
        git('switch', '-q', '-c', 'merge', 'main');
        git('merge', '-q', '--no-ff', '--no-edit', 'work');
        tidyMain();
        git('switch', '-q', 'merge');
        save({ 'a.ts': 2, 'b.ts': 3 });
      },
    ],
  ])('when %s', (_situation, arrange) => {
    it('passes', () => {
      arrange();

      expect(check().status).toBe(0);
    });
  });

  describe('when a rule the base has no count for appears', () => {
    beforeEach(() => {
      writeFileSync(
        path.join(checkout, 'eslint-suppressions.json'),
        JSON.stringify({ 'a.ts': { rule: { count: 2 }, newer: { count: 4 } }, 'b.ts': { rule: { count: 3 } } }),
      );
    });

    it('fails', () => {
      expect(check().stderr).toContain('allows 4 of newer, up from 0');
    });

    describe('when new suppressions are allowed', () => {
      it('passes', () => {
        expect(check({ ALLOW_NEW_SUPPRESSIONS: 'true' }).status).toBe(0);
      });

      it('still fails a count that rose', () => {
        save({ 'a.ts': 3, 'b.ts': 3 });

        expect(check({ ALLOW_NEW_SUPPRESSIONS: 'true' }).status).toBe(1);
      });
    });
  });

  describe('when the branch adds the file', () => {
    it('passes', () => {
      git('rm', '-q', 'eslint-suppressions.json');
      git('commit', '-q', '-m', 'without');
      git('branch', '-f', 'main', 'HEAD');
      save({ 'a.ts': 9 });

      expect(check().status).toBe(0);
    });
  });
});
