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

  function check() {
    return spawnSync(process.execPath, [script, 'main'], { cwd: checkout, encoding: 'utf8' });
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
});
