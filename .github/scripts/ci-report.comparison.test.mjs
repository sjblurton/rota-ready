import { spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import process from 'node:process';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

const script = path.join(import.meta.dirname, 'ci-report.mjs');
const MAIN_COMMIT = 'a'.repeat(40);

const metric = (covered, total) => ({ covered, total, skipped: 0, pct: 0 });
const fileMetrics = (lines, branches) => ({ lines, branches });

describe('ci-report comparison with main', () => {
  let root;
  let report;

  function writeFile(relativePath, content) {
    const file = path.join(root, relativePath);
    mkdirSync(path.dirname(file), { recursive: true });
    writeFileSync(file, content);
  }

  function writeJourney(files) {
    writeFile('apps/web/journey-coverage/coverage-summary.json', JSON.stringify(files));
  }

  function writeMain() {
    writeFile(
      'main-journey-coverage/journey-coverage-main.json',
      JSON.stringify({ commit: MAIN_COMMIT, files: mainFiles }),
    );
  }

  function runReport(env = {}) {
    spawnSync('node', [script, 'origin/main', 'ci-report.md'], {
      cwd: root,
      encoding: 'utf8',
      env: { ...process.env, ...env },
    });
    report = readFileSync(path.join(root, 'ci-report.md'), 'utf8');
  }

  const mainFiles = {
    'apps/web/src/steady.ts': fileMetrics({ covered: 8, total: 10 }, { covered: 4, total: 6 }),
    'apps/web/src/shrinking.ts': fileMetrics({ covered: 10, total: 10 }, { covered: 2, total: 2 }),
  };

  beforeEach(() => {
    root = mkdtempSync(path.join(tmpdir(), 'ci-report-comparison-'));
  });

  afterEach(() => {
    rmSync(root, { recursive: true, force: true });
  });

  describe('when main has no journey coverage', () => {
    beforeEach(() => {
      writeJourney({ 'src/steady.ts': fileMetrics(metric(8, 10), metric(4, 6)) });
      runReport();
    });

    it('says there is nothing to compare with', () => {
      expect(report).toContain('Nothing to compare the web row with');
    });

    it('keeps the figures without a change', () => {
      expect(report).toContain('| Web (journey) | 80.0% (8/10) | 66.7% (4/6) |');
    });
  });

  describe('when main saved a summary that is not JSON', () => {
    beforeEach(() => {
      writeJourney({ 'src/steady.ts': fileMetrics(metric(8, 10), metric(4, 6)) });
      writeFile('main-journey-coverage/journey-coverage-main.json', '{not json');
      runReport();
    });

    it('says there is nothing to compare with', () => {
      expect(report).toContain('Nothing to compare the web row with');
    });
  });

  describe('when the journey is the same as main', () => {
    beforeEach(() => {
      writeMain();
      writeJourney({
        'src/steady.ts': fileMetrics(metric(8, 10), metric(3, 6)),
        'src/shrinking.ts': fileMetrics(metric(10, 10), metric(2, 2)),
      });
      runReport({ BASE_SHA: MAIN_COMMIT });
    });

    it('says the lines are the same as main', () => {
      expect(report).toContain('| Web (journey) | 90.0% (18/20), same as `main` |');
    });

    it('treats a branch moving by one as noise', () => {
      expect(report).toContain('62.5% (5/8), same as `main` |');
    });

    it('names the commit it compared with', () => {
      expect(report).toContain('Compared with `main` at `aaaaaaa`.');
    });

    it('lists no moved file', () => {
      expect(report).toContain("No web file's coverage moved from `main`");
    });
  });

  describe('when the journey no longer reaches code and adds code it does not reach', () => {
    beforeEach(() => {
      writeMain();
      writeJourney({
        'src/steady.ts': fileMetrics(metric(8, 10), metric(4, 6)),
        'src/shrinking.ts': fileMetrics(metric(7, 10), metric(2, 2)),
        'src/new-page.tsx': fileMetrics(metric(0, 12), metric(0, 4)),
      });
      runReport({ BASE_SHA: MAIN_COMMIT });
    });

    it('shows how far the lines went down', () => {
      expect(report).toContain('| Web (journey) | 46.9% (15/32), down 43.1 from `main`');
    });

    it('says coverage dropped', () => {
      expect(report).toContain('Web coverage dropped from `main`. The files behind it come first:');
    });

    it('names the new code the journey does not reach', () => {
      expect(report).toContain(
        '| `apps/web/src/new-page.tsx` | 0.0% (0/12) | 0.0% (0/4) | new file, 12 new lines not run, 4 new branches not run |',
      );
    });

    it('names the code it no longer reaches', () => {
      expect(report).toContain('| `apps/web/src/shrinking.ts` | 70.0% (7/10) | 100.0% (2/2) | 3 lines no longer run |');
    });

    it('leaves out a file that did not move', () => {
      expect(report).not.toContain('| `apps/web/src/steady.ts` |');
    });
  });

  describe('when a web file main measured is gone from this run', () => {
    beforeEach(() => {
      writeMain();
      writeJourney({ 'src/steady.ts': fileMetrics(metric(8, 10), metric(4, 6)) });
      runReport({ BASE_SHA: MAIN_COMMIT });
    });

    it('says coverage dropped', () => {
      expect(report).toContain('down');
    });

    it('lists the removed file with how many lines were run', () => {
      expect(report).toContain('| `apps/web/src/shrinking.ts` | removed | removed | removed, 10 lines were run |');
    });

    it('does not say no file moved', () => {
      expect(report).not.toContain("No web file's coverage moved");
    });
  });

  describe('when main saved a file name that could break the table', () => {
    beforeEach(() => {
      writeFile(
        'main-journey-coverage/journey-coverage-main.json',
        JSON.stringify({
          commit: MAIN_COMMIT,
          files: {
            ...mainFiles,
            'apps/web/src/a|b`<img>.ts': fileMetrics({ covered: 1, total: 1 }, { covered: 0, total: 0 }),
          },
        }),
      );
      writeJourney({
        'src/steady.ts': fileMetrics(metric(8, 10), metric(4, 6)),
        'src/shrinking.ts': fileMetrics(metric(10, 10), metric(2, 2)),
      });
      runReport({ BASE_SHA: MAIN_COMMIT });
    });

    it('leaves the name out of the report', () => {
      expect(report).not.toContain('<img>');
    });
  });

  describe('when main saved a commit that is not a SHA', () => {
    beforeEach(() => {
      writeFile(
        'main-journey-coverage/journey-coverage-main.json',
        JSON.stringify({ commit: 'x](http://evil)', files: mainFiles }),
      );
      writeJourney({ 'src/steady.ts': fileMetrics(metric(8, 10), metric(4, 6)) });
      runReport();
    });

    it('compares nothing', () => {
      expect(report).toContain('Nothing to compare the web row with');
    });
  });

  describe('when main was at an older commit than the PR base', () => {
    beforeEach(() => {
      writeMain();
      writeJourney({
        'src/steady.ts': fileMetrics(metric(8, 10), metric(4, 6)),
        'src/shrinking.ts': fileMetrics(metric(10, 10), metric(2, 2)),
      });
      runReport({ BASE_SHA: 'b'.repeat(40) });
    });

    it('names both commits', () => {
      expect(report).toContain("Compared with `main` at `aaaaaaa`, which is not in this PR's base (`bbbbbbb`).");
    });
  });

  describe('when the journey coverage is incomplete', () => {
    beforeEach(() => {
      writeMain();
      writeJourney({ 'src/steady.ts': fileMetrics(metric(8, 10), metric(4, 6)) });
      writeFile('apps/web/journey-coverage/incomplete.txt', 'stop coverage: took over 10 s\n');
      runReport();
    });

    it('compares nothing', () => {
      expect(report).not.toContain('Compared with');
    });
  });
});
