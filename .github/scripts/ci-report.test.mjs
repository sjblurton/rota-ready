import { spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

const script = path.join(import.meta.dirname, 'ci-report.mjs');

const metric = (covered, total) => ({ covered, total, skipped: 0, pct: 0 });
const fileMetrics = (lines, branches) => ({ lines, branches });

describe('ci-report journey coverage', () => {
  let root;
  let result;

  function writeFile(relativePath, content) {
    const file = path.join(root, relativePath);
    mkdirSync(path.dirname(file), { recursive: true });
    writeFileSync(file, content);
  }

  function writeJourneySummary(summary) {
    writeFile('apps/web/journey-coverage/coverage-summary.json', JSON.stringify(summary));
  }

  function runReport() {
    result = spawnSync('node', [script, 'ci-report.md'], { cwd: root, encoding: 'utf8' });
    return readFileSync(path.join(root, 'ci-report.md'), 'utf8');
  }

  beforeEach(() => {
    root = mkdtempSync(path.join(tmpdir(), 'ci-report-'));
    writeFile('apps/web/src/main.tsx', 'export const main = 1;');
    writeFile('apps/web/src/types.d.ts', '');
    writeFile(
      'apps/api/coverage/coverage-summary.json',
      JSON.stringify({
        total: { lines: metric(5, 10), branches: metric(1, 2) },
        '/work/apps/api/src/users.ts': { lines: metric(5, 10), branches: metric(1, 2) },
      }),
    );
    writeFile(
      'apps/web/coverage/coverage-summary.json',
      JSON.stringify({ total: { lines: metric(1, 100), branches: metric(1, 100) } }),
    );
  });

  afterEach(() => {
    rmSync(root, { recursive: true, force: true });
  });

  describe('when the journey coverage file is missing', () => {
    let report;
    beforeEach(() => {
      report = runReport();
    });

    it('still writes the report and exits 0', () => {
      expect(result.status).toBe(0);
    });

    it('says the web line has no journey coverage', () => {
      expect(report).toContain('- Web (journey): no journey coverage on this run');
    });

    it('does not fall back to the web Vitest figure', () => {
      expect(report).not.toContain('1.0% lines');
    });

    it('keeps the API line', () => {
      expect(report).toContain('- API: 50.0% lines, 50.0% branches');
    });

    it('leaves out the sections with nothing in them', () => {
      expect(report).not.toContain('### Less coverage than `main`');
    });
  });

  describe.each([
    ['not JSON', '{not json'],
    ['without any web source file', JSON.stringify({ total: {} })],
  ])('when the journey coverage file is %s', (_name, content) => {
    let report;
    beforeEach(() => {
      writeFile('apps/web/journey-coverage/coverage-summary.json', content);
      report = runReport();
    });

    it('exits 0', () => {
      expect(result.status).toBe(0);
    });

    it('says the web line has no journey coverage', () => {
      expect(report).toContain('- Web (journey): no journey coverage on this run');
    });
  });

  describe('when the journey ran', () => {
    let report;
    beforeEach(() => {
      writeJourneySummary({
        total: fileMetrics(metric(99, 99), metric(99, 99)),
        'src/main.tsx': fileMetrics(metric(3, 4), metric(1, 2)),
        'src/never-run.tsx': fileMetrics(metric(0, 5), metric(0, 2)),
        'src/only-types.ts': fileMetrics(metric(0, 0), metric(0, 0)),
      });
      report = runReport();
    });

    it('shows the web line from the journey, with a file it never loaded counted at 0%', () => {
      expect(report).toContain('- Web (journey): 33.3% lines, 25.0% branches');
    });

    it('leaves out a file with no lines', () => {
      expect(report).not.toContain('only-types.ts');
    });
  });

  describe('when some coverage calls failed during the journey', () => {
    let report;
    beforeEach(() => {
      writeJourneySummary({ 'src/main.tsx': fileMetrics(metric(3, 4), metric(1, 2)) });
      writeFile(
        'apps/web/journey-coverage/incomplete.txt',
        'stop coverage: took over 10 s\nsource map missing on disk: login-AbC.js.map\nstop coverage: took over 10 s\n',
      );
      report = runReport();
    });

    it('still writes the report and exits 0', () => {
      expect(result.status).toBe(0);
    });

    it('says the web line is incomplete, gives no total and counts the failed calls', () => {
      expect(report).toContain('- Web (journey): incomplete, so no total (3 coverage calls failed)');
    });

    it('names each reason once, in a folded block', () => {
      expect(report).toContain(
        '<details><summary>Why</summary>\n\n- source map missing on disk: login-AbC.js.map\n- stop coverage: took over 10 s\n\n</details>',
      );
    });
  });

  describe('when many different coverage calls failed', () => {
    beforeEach(() => {
      writeJourneySummary({ 'src/main.tsx': fileMetrics(metric(3, 4), metric(1, 2)) });
      writeFile('apps/web/journey-coverage/incomplete.txt', 'a\nb\nc\nd\ne\n');
    });

    it('names three reasons at most', () => {
      const report = runReport();
      expect([report.includes('- c'), report.includes('- d')]).toEqual([true, false]);
    });
  });

  describe('when TanStack split a route into parts', () => {
    let report;
    beforeEach(() => {
      writeFile('apps/web/src/routes/login.tsx', '');
      writeJourneySummary({
        'src/routes/login.tsxtsr-split=component': fileMetrics(metric(2, 3), metric(0, 0)),
        'src/main.tsx': fileMetrics(metric(1, 1), metric(0, 0)),
      });
      report = runReport();
    });

    it('counts the lines once', () => {
      expect(report).toContain('- Web (journey): 75.0% lines');
    });
  });
});
