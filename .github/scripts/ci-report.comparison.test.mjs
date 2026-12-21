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
    spawnSync('node', [script, 'ci-report.md'], {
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
      expect(report).toContain('- Web (journey): 80.0% lines, 66.7% branches');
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
      expect(report).toContain('- Web (journey): 90.0% lines (same as `main`)');
    });

    it("says the branch figure counts the React Compiler's checks, with no comparison", () => {
      expect(report).toContain("62.5% branches, counting the React Compiler's checks");
    });

    it('names the commit it compared with', () => {
      expect(report).toContain('Compared with `main` at `aaaaaaa`.');
    });

    it('shows no warning', () => {
      expect(report).not.toContain('Warning');
    });

    it('lists no file with less coverage', () => {
      expect(report).not.toContain('### Less coverage than `main`');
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
      expect(report).toContain('- Web (journey): 46.9% lines (down 43.1 from `main`)');
    });

    it('warns at the top, before the first section', () => {
      expect(report).toMatch(
        /^<!-- ci-report -->\n## CI report\n\n\*\*Warning: coverage dropped from `main` in Web\.\*\*/,
      );
    });

    it('lists the files with less coverage', () => {
      expect(report).toContain('### Less coverage than `main`');
    });

    it('lists a new file with lines not run, because the total dropped', () => {
      expect(report).toContain('| `new-page.tsx` | new | 0.0% / 0.0% | new, 0 of 12 lines run |');
    });

    it('names the code it no longer reaches', () => {
      expect(report).toContain('| `shrinking.ts` | 100.0% / 100.0% | 70.0% / 100.0% | 3 lines no longer run |');
    });

    it('leaves out a file that did not move', () => {
      expect(report).not.toContain('| `steady.ts` |');
    });
  });

  describe("when the React Compiler's checks add branches to a file whose lines all still run (#792)", () => {
    const alert = 'bank-holidays-this-week-alert.tsx';

    beforeEach(() => {
      writeFile(
        'main-journey-coverage/journey-coverage-main.json',
        JSON.stringify({
          commit: MAIN_COMMIT,
          files: { [`apps/web/src/${alert}`]: fileMetrics({ covered: 14, total: 14 }, { covered: 9, total: 14 }) },
        }),
      );
      writeJourney({ [`src/${alert}`]: fileMetrics(metric(14, 14), metric(7, 18)) });
      runReport({ BASE_SHA: MAIN_COMMIT });
    });

    it('shows no warning', () => {
      expect(report).not.toContain('Warning');
    });

    it('lists no file with less coverage', () => {
      expect(report).not.toContain('### Less coverage than `main`');
    });

    it('still shows the branch figure, marked', () => {
      expect(report).toContain("38.9% branches, counting the React Compiler's checks");
    });
  });

  describe('when two files that dropped share a name', () => {
    beforeEach(() => {
      writeFile(
        'main-journey-coverage/journey-coverage-main.json',
        JSON.stringify({
          commit: MAIN_COMMIT,
          files: {
            'apps/web/src/a/index.ts': fileMetrics({ covered: 5, total: 5 }, { covered: 0, total: 0 }),
            'apps/web/src/b/index.ts': fileMetrics({ covered: 5, total: 5 }, { covered: 0, total: 0 }),
          },
        }),
      );
      writeJourney({
        'src/a/index.ts': fileMetrics(metric(1, 5), metric(0, 0)),
        'src/b/index.ts': fileMetrics(metric(2, 5), metric(0, 0)),
      });
      runReport({ BASE_SHA: MAIN_COMMIT });
    });

    it('shows each with its folder', () => {
      expect(report).toMatch(/\| `a\/index\.ts` \|[^\n]*\n\| `b\/index\.ts` \|/);
    });
  });

  describe('when a web file main measured is gone from this run', () => {
    beforeEach(() => {
      writeMain();
      writeJourney({ 'src/steady.ts': fileMetrics(metric(8, 10), metric(4, 6)) });
      runReport({ BASE_SHA: MAIN_COMMIT });
    });

    it('lists the removed file with how many lines were run', () => {
      expect(report).toContain('| `shrinking.ts` | 100.0% / 100.0% | removed | removed, 10 lines were run |');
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

  describe('when this run has a web file name that could break the table', () => {
    beforeEach(() => {
      writeMain();
      writeJourney({
        'src/steady.ts': fileMetrics(metric(8, 10), metric(4, 6)),
        'src/shrinking.ts': fileMetrics(metric(10, 10), metric(2, 2)),
        'src/a|b`<img>.ts': fileMetrics(metric(0, 5), metric(0, 0)),
      });
      runReport({ BASE_SHA: MAIN_COMMIT });
    });

    it('lists the new file, which has lines not run', () => {
      expect(report).toContain('| `a_b__img_.ts` |');
    });

    it('keeps the unsafe characters out of the report', () => {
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
