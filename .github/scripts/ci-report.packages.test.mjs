import { spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import process from 'node:process';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

const script = path.join(import.meta.dirname, 'ci-report.mjs');
const MAIN_COMMIT = 'a'.repeat(40);
const RUNNER = '/home/runner/work/rota-ready/rota-ready';

const metric = (covered, total) => ({ covered, total, skipped: 0, pct: 0 });
const fileMetrics = (lines, branches) => ({ lines, branches });
const savedMetrics = (lines, branches) => ({
  lines: { covered: lines[0], total: lines[1] },
  branches: { covered: branches[0], total: branches[1] },
});

describe('ci-report comparison of the API and packages with main', () => {
  let root;
  let report;

  function writeFile(relativePath, content) {
    const file = path.join(root, relativePath);
    mkdirSync(path.dirname(file), { recursive: true });
    writeFileSync(file, content);
  }

  function writeSummary({ dir, files }) {
    const entries = Object.entries(files).map(([name, metrics]) => [`${RUNNER}/${dir}/${name}`, metrics]);
    const all = Object.values(files);
    const sum = (key, field) => all.reduce((total, metrics) => total + metrics[key][field], 0);
    const total = fileMetrics(
      metric(sum('lines', 'covered'), sum('lines', 'total')),
      metric(sum('branches', 'covered'), sum('branches', 'total')),
    );
    writeFile(`${dir}/coverage/coverage-summary.json`, JSON.stringify({ total, ...Object.fromEntries(entries) }));
  }

  function writeMain(packages, commit = MAIN_COMMIT) {
    writeFile('main-package-coverage/package-coverage-main.json', JSON.stringify({ commit, packages }));
  }

  function runReport(env = {}) {
    spawnSync('node', [script, 'ci-report.md'], { cwd: root, encoding: 'utf8', env: { ...process.env, ...env } });
    report = readFileSync(path.join(root, 'ci-report.md'), 'utf8');
  }

  const apiMain = {
    'apps/api/src/users.ts': savedMetrics([10, 10], [4, 4]),
    'apps/api/src/index.ts': savedMetrics([10, 10], [2, 2]),
  };

  beforeEach(() => {
    root = mkdtempSync(path.join(tmpdir(), 'ci-report-packages-'));
  });

  afterEach(() => {
    rmSync(root, { recursive: true, force: true });
  });

  describe('when main has no package coverage yet', () => {
    beforeEach(() => {
      writeSummary({ dir: 'apps/api', files: { 'src/users.ts': fileMetrics(metric(10, 10), metric(4, 4)) } });
      runReport();
    });

    it('says there is nothing to compare with', () => {
      expect(report).toContain('Nothing to compare the API and package rows with');
    });

    it('keeps the figures without a change', () => {
      expect(report).toContain('- API: 100.0% lines, 100.0% branches');
    });
  });

  describe('when the API is the same as main', () => {
    beforeEach(() => {
      writeMain({ 'apps/api': apiMain });
      writeSummary({
        dir: 'apps/api',
        files: {
          'src/users.ts': fileMetrics(metric(10, 10), metric(4, 4)),
          'src/index.ts': fileMetrics(metric(10, 10), metric(2, 2)),
        },
      });
      runReport({ BASE_SHA: MAIN_COMMIT });
    });

    it('says both figures are the same as main', () => {
      expect(report).toContain('- API: 100.0% lines (same as `main`), 100.0% branches (same as `main`)');
    });

    it('shows no warning', () => {
      expect(report).not.toContain('Warning');
    });

    it('names the commit it compared with', () => {
      expect(report).toContain('Compared with `main` at `aaaaaaa`.');
    });
  });

  describe('when the API and Shared lose coverage', () => {
    beforeEach(() => {
      writeMain({
        'apps/api': apiMain,
        'packages/shared': { 'packages/shared/src/dates.ts': savedMetrics([10, 10], [2, 2]) },
      });
      writeSummary({
        dir: 'apps/api',
        files: {
          'src/users.ts': fileMetrics(metric(10, 10), metric(1, 4)),
          'src/index.ts': fileMetrics(metric(10, 10), metric(2, 2)),
        },
      });
      writeSummary({ dir: 'packages/shared', files: { 'src/dates.ts': fileMetrics(metric(9, 10), metric(2, 2)) } });
      runReport({ BASE_SHA: MAIN_COMMIT });
    });

    it('names both packages in the warning', () => {
      expect(report).toMatch(
        /^<!-- ci-report -->\n## CI report\n\n\*\*Warning: coverage dropped from `main` in API and Shared\./,
      );
    });

    it('shows how far the API branches went down', () => {
      expect(report).toContain('- API: 100.0% lines (same as `main`), 50.0% branches (down 50.0 from `main`)');
    });

    it('lists the file of each package that dropped, by file name', () => {
      expect(report).toContain('| `users.ts` | 100.0% / 100.0% | 100.0% / 25.0% | 3 branches no longer run |');
    });

    it('lists the Shared file too', () => {
      expect(report).toContain('| `dates.ts` | 100.0% / 100.0% | 90.0% / 100.0% | 1 lines no longer run |');
    });
  });

  describe('when main saved a package file name that could break the table', () => {
    beforeEach(() => {
      writeMain({ 'apps/api': { ...apiMain, 'apps/api/src/a|b`<img>.ts': savedMetrics([1, 1], [0, 0]) } });
      writeSummary({ dir: 'apps/api', files: { 'src/users.ts': fileMetrics(metric(10, 10), metric(4, 4)) } });
      runReport({ BASE_SHA: MAIN_COMMIT });
    });

    it('leaves the name out of the report', () => {
      expect(report).not.toContain('<img>');
    });
  });

  describe('when the web and package comparisons are at different commits', () => {
    beforeEach(() => {
      writeMain({ 'apps/api': apiMain }, 'b'.repeat(40));
      writeFile(
        'main-journey-coverage/journey-coverage-main.json',
        JSON.stringify({
          commit: MAIN_COMMIT,
          files: { 'apps/web/src/steady.ts': savedMetrics([8, 10], [4, 6]) },
        }),
      );
      const journey = { 'src/steady.ts': fileMetrics(metric(8, 10), metric(4, 6)) };
      writeFile('apps/web/journey-coverage/coverage-summary.json', JSON.stringify(journey));
      writeSummary({ dir: 'apps/api', files: { 'src/users.ts': fileMetrics(metric(10, 10), metric(4, 4)) } });
      runReport({ BASE_SHA: MAIN_COMMIT });
    });

    it('says which commit each row was compared with', () => {
      expect(report).toContain('The web row is compared with `main` at `aaaaaaa`.');
    });

    it('says it for the packages too', () => {
      expect(report).toContain('The API and package rows are compared with `main` at `bbbbbbb`');
    });
  });
});
