import { spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import process from 'node:process';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

const script = path.join(import.meta.dirname, 'ci-report.mjs');
const repositoryUrl = 'https://github.com/o/r';

function istanbul(files) {
  const entries = Object.entries(files).map(([file, { ran = [], notRun = [], branches = [] }]) => {
    const statementMap = {};
    const s = {};
    for (const [index, line] of [...ran, ...notRun].entries()) {
      statementMap[index] = { start: { line, column: 0 }, end: { line, column: 1 } };
      s[index] = ran.includes(line) ? 1 : 0;
    }
    const branchMap = {};
    const b = {};
    for (const [index, { line, counts }] of branches.entries()) {
      const location = { start: { line, column: 0 } };
      branchMap[index] = { type: 'if', loc: location, locations: counts.map(() => location) };
      b[index] = counts;
    }
    return [file, { path: file, statementMap, s, branchMap, b, fnMap: {}, f: {} }];
  });
  return JSON.stringify(Object.fromEntries(entries));
}

function lines(count) {
  const statements = Array.from({ length: count }, (_, index) => `export const v${index} = ${index};`);
  return statements.join('\n');
}

function location({ start, end }) {
  return { start: { line: start, column: 0 }, end: { line: end, column: 1 } };
}

function spanning(files) {
  const entries = Object.entries(files).map(([file, { statements = [], functions = [], branches = [] }]) => {
    const statementMap = Object.fromEntries(statements.map((statement, index) => [index, location(statement)]));
    const s = Object.fromEntries(statements.map(({ count }, index) => [index, count]));
    const functionMap = Object.fromEntries(
      functions.map((function_, index) => [index, { name: 'f', decl: location(function_), loc: location(function_) }]),
    );
    const f = Object.fromEntries(functions.map(({ count }, index) => [index, count]));
    const branchMap = Object.fromEntries(
      branches.map((branch, index) => [index, { type: 'if', loc: location(branch), locations: [location(branch)] }]),
    );
    const b = Object.fromEntries(branches.map(({ count }, index) => [index, [count]]));
    return [file, { path: file, statementMap, s, branchMap, b, fnMap: functionMap, f }];
  });
  return JSON.stringify(Object.fromEntries(entries));
}

describe('ci-report diff coverage', () => {
  let root;
  let report;

  function writeFile(relativePath, content) {
    const file = path.join(root, relativePath);
    mkdirSync(path.dirname(file), { recursive: true });
    writeFileSync(file, content);
  }

  function git(...gitArguments) {
    return spawnSync('git', gitArguments, { cwd: root, encoding: 'utf8' }).stdout.trim();
  }

  function commitChange(files) {
    for (const [file, content] of Object.entries(files)) {
      writeFile(file, content);
    }
    git('add', '-A');
    git('-c', 'user.name=t', '-c', 'user.email=t@t', 'commit', '-q', '-m', 'change');
  }

  function runReport() {
    runReportAt(git('rev-parse', 'HEAD'));
  }

  function runReportAt(headSha) {
    spawnSync('node', [script, 'ci-report.md'], {
      cwd: root,
      encoding: 'utf8',
      env: {
        ...process.env,
        BASE_SHA: base,
        HEAD_SHA: headSha,
        PR_NUMBER: '7',
        REPO_URL: repositoryUrl,
      },
    });
    report = readFileSync(path.join(root, 'ci-report.md'), 'utf8');
  }

  function reportWith(journey) {
    commitChange({ 'apps/web/src/hook.ts': lines(10) });
    writeFile('apps/web/coverage/coverage-final.json', istanbul({ 'apps/web/src/hook.ts': { notRun: [3, 5, 8] } }));
    writeFile('apps/web/journey-coverage/coverage-final.json', spanning({ 'src/hook.ts': journey }));
    runReport();
  }

  let base;

  beforeEach(() => {
    root = mkdtempSync(path.join(tmpdir(), 'ci-report-diff-'));
    git('init', '-q');
    commitChange({ 'README.md': 'x' });
    base = git('rev-parse', 'HEAD');
  });

  afterEach(() => {
    rmSync(root, { recursive: true, force: true });
  });

  describe('when every changed line ran in a test', () => {
    beforeEach(() => {
      commitChange({ 'apps/api/src/a.ts': lines(3) });
      writeFile('apps/api/coverage/coverage-final.json', istanbul({ 'apps/api/src/a.ts': { ran: [1, 2, 3] } }));
      runReport();
    });

    it('says so', () => {
      expect(report).toContain('All 3 changed lines ran in tests.');
    });
  });

  describe('when some changed lines never ran', () => {
    beforeEach(() => {
      commitChange({ 'apps/api/src/a.ts': lines(4) });
      writeFile(
        'apps/api/coverage/coverage-final.json',
        istanbul({
          'apps/api/src/a.ts': { ran: [1, 2], notRun: [3, 4], branches: [{ line: 2, counts: [1, 0] }] },
        }),
      );
      runReport();
    });

    it('shows the figure with the branches not run', () => {
      expect(report).toContain('Changed code tested: 2 of 4 lines (50%), 1 branch on changed lines not run');
    });

    it('lists the lines as one range linking the PR files tab', () => {
      expect(report).toMatch(
        /\| `a\.ts` \| \[3–4\]\(https:\/\/github\.com\/o\/r\/pull\/7\/files#diff-[0-9a-f]{64}R3\) \|/,
      );
    });
  });

  describe('when a web file was run only by a journey test', () => {
    beforeEach(() => {
      commitChange({ 'apps/web/src/page.tsx': lines(2), 'apps/web/src/other.tsx': lines(2) });
      writeFile('apps/web/coverage/coverage-final.json', istanbul({ 'apps/web/src/other.tsx': { ran: [1, 2] } }));
      writeFile(
        'apps/web/journey-coverage/coverage-final.json',
        istanbul({ 'src/page.tsx': { ran: [1], notRun: [2] } }),
      );
      runReport();
    });

    it('counts the journey line as tested and lists the one nothing ran', () => {
      expect(report).toContain('Changed code tested: 3 of 4 lines (75%)');
    });

    it('names the file with its untested line', () => {
      expect(report).toMatch(/\| `page\.tsx` \| \[2\]\(/);
    });
  });

  describe('when the journey maps a statement over lines that start no statement of its own', () => {
    beforeEach(() => {
      commitChange({ 'apps/web/src/hook.ts': lines(8) });
      writeFile(
        'apps/web/coverage/coverage-final.json',
        istanbul({ 'apps/web/src/hook.ts': { notRun: [1, 2, 3, 4, 5, 6, 7, 8] } }),
      );
      writeFile(
        'apps/web/journey-coverage/coverage-final.json',
        spanning({
          'src/hook.ts': {
            statements: [
              { start: 1, end: 4, count: 3 },
              { start: 1, end: 2, count: 3 },
              { start: 5, end: 8, count: 0 },
              { start: 5, end: 5, count: 0 },
            ],
          },
        }),
      );
      runReport();
    });

    it('counts the lines inside a statement the journey ran as run', () => {
      expect(report).toContain('Changed code tested: 4 of 8 lines (50%)');
    });

    it('still lists the lines inside a statement the journey never ran', () => {
      expect(report).toMatch(/\| `hook\.ts` \| \[5–8\]\(/);
    });
  });

  describe('when an unmapped line sits inside a smaller location the journey did or did not run', () => {
    const outer = { start: 1, end: 10, count: 3 };

    describe('inside a branch arm that never ran, within a statement that ran', () => {
      beforeEach(() => {
        reportWith({ statements: [outer], branches: [{ start: 4, end: 6, count: 0 }] });
      });

      it('leaves that line not run', () => {
        expect(report).toContain('Changed code tested: 3 of 4 lines (75%)');
      });

      it('lists the line', () => {
        expect(report).toMatch(/\| `hook\.ts` \| \[5\]\(/);
      });
    });

    describe('inside a function that never ran, within a statement that ran', () => {
      beforeEach(() => {
        reportWith({ statements: [outer], functions: [{ start: 4, end: 6, count: 0 }] });
      });

      it('leaves that line not run', () => {
        expect(report).toContain('Changed code tested: 3 of 4 lines (75%)');
      });
    });

    describe('inside a branch arm that ran', () => {
      beforeEach(() => {
        reportWith({ statements: [outer], branches: [{ start: 4, end: 6, count: 2 }] });
      });

      it('counts every line as run', () => {
        expect(report).toContain('All 4 changed lines ran in tests.');
      });
    });
  });

  describe('when one journey entry lists a line as not run and another entry of the file spans it', () => {
    beforeEach(() => {
      commitChange({ 'apps/web/src/x.tsx': lines(6) });
      writeFile('apps/web/coverage/coverage-final.json', istanbul({ 'apps/web/src/x.tsx': { notRun: [2, 3] } }));
      writeFile(
        'apps/web/journey-coverage/coverage-final.json',
        spanning({
          'src/x.tsx': { statements: [{ start: 2, end: 2, count: 0 }] },
          'src/x.tsxtsr-split=component': { statements: [{ start: 1, end: 6, count: 4 }] },
        }),
      );
      runReport();
    });

    it('keeps the listed line at not run and fills the unlisted one', () => {
      expect(report).toContain('Changed code tested: 2 of 3 lines (67%)');
    });
  });

  describe('when only tests, docs and shadcn files changed', () => {
    beforeEach(() => {
      commitChange({
        'apps/api/src/a.test.ts': lines(2),
        'docs/x.md': 'text',
        'apps/web/src/shadcn/button.tsx': lines(2),
      });
      runReport();
    });

    it('measures none of them', () => {
      expect(report).toContain('No changed lines to measure.');
    });
  });

  describe('when CI scripts changed', () => {
    beforeEach(() => {
      commitChange({ '.github/scripts/a.mjs': lines(2), '.github/scripts/b.sh': 'echo' });
      runReport();
    });

    it('counts them as one line, not measured', () => {
      expect(report).toContain('Changed but not measured: 2 CI script files');
    });
  });

  describe('when more than ten files have untested lines', () => {
    beforeEach(() => {
      const names = Array.from({ length: 12 }, (_, index) => `apps/api/src/f${index}.ts`);
      commitChange(Object.fromEntries(names.map((name) => [name, lines(1)])));
      const notRun = Object.fromEntries(names.map((name) => [name, { notRun: [1] }]));
      writeFile('apps/api/coverage/coverage-final.json', istanbul(notRun));
      runReport();
    });

    it('folds the rest into a details block', () => {
      expect(report).toContain('<details><summary>2 more files</summary>');
    });
  });

  describe('when two files with untested lines share a name', () => {
    beforeEach(() => {
      commitChange({ 'apps/api/src/a/index.ts': lines(1), 'apps/api/src/b/index.ts': lines(1) });
      writeFile(
        'apps/api/coverage/coverage-final.json',
        istanbul({ 'apps/api/src/a/index.ts': { notRun: [1] }, 'apps/api/src/b/index.ts': { notRun: [1] } }),
      );
      runReport();
    });

    it('adds the folder to tell them apart', () => {
      expect(report).toMatch(/`a\/index\.ts`[\s\S]*`b\/index\.ts`/);
    });
  });

  describe('when the tests ran on a merge commit and main added lines above the PR change', () => {
    beforeEach(() => {
      commitChange({ 'apps/api/src/a.ts': 'one\ntwo\nthree\n' });
      const before = git('rev-parse', 'HEAD');
      git('checkout', '-q', '-b', 'pr');
      commitChange({ 'apps/api/src/a.ts': 'one\ntwo\nthree\nfour\n' });
      git('checkout', '-q', before);
      git('checkout', '-q', '-b', 'main-moved');
      commitChange({ 'apps/api/src/a.ts': 'top1\ntop2\none\ntwo\nthree\n' });
      git('-c', 'user.name=t', '-c', 'user.email=t@t', 'merge', '--no-ff', '-q', '-m', 'merge', 'pr');
      writeFile(
        'apps/api/coverage/coverage-final.json',
        istanbul({ 'apps/api/src/a.ts': { ran: [1, 2, 3, 4, 5], notRun: [6] } }),
      );
      base = before;
      runReportAt(git('rev-parse', 'pr'));
    });

    it('looks the changed line up in the merge commit numbering', () => {
      expect(report).toContain('Changed code tested: 0 of 1 lines (0%)');
    });

    it('links it by the PR own line number', () => {
      expect(report).toMatch(/\| `a\.ts` \| \[6\]\(.*#diff-[0-9a-f]{64}R4\) \|/);
    });
  });

  describe('when the report has no key screen change, and the run is known', () => {
    beforeEach(() => {
      runReport();
    });

    it('leaves out the key screens and the journey screenshots link', () => {
      expect([report.includes('key screen'), report.includes('journey screenshots')]).toEqual([false, false]);
    });

    it('shows no comparison with main', () => {
      expect(report).not.toContain('from `main`');
    });
  });
});
