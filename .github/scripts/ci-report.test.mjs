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

  function runReportAgainst(baseRef) {
    result = spawnSync('node', [script, baseRef, 'ci-report.md'], { cwd: root, encoding: 'utf8' });
    return readFileSync(path.join(root, 'ci-report.md'), 'utf8');
  }

  function runReport() {
    result = spawnSync('node', [script, 'origin/main', 'ci-report.md'], { cwd: root, encoding: 'utf8' });
    return readFileSync(path.join(root, 'ci-report.md'), 'utf8');
  }

  beforeEach(() => {
    root = mkdtempSync(path.join(tmpdir(), 'ci-report-'));
    writeFile('apps/web/src/main.tsx', '');
    writeFile('apps/web/src/never-run.tsx', 'export const neverRun = 1;');
    writeFile('apps/web/src/only-types.ts', 'export type Shape = { id: string };');
    writeFile('apps/web/src/shadcn/button.tsx', '');
    writeFile('apps/web/src/types.d.ts', '');
    writeFile('apps/web/src/main.test.tsx', '');
    writeFile(
      'apps/api/coverage/coverage-summary.json',
      JSON.stringify({ total: { lines: metric(5, 10), branches: metric(1, 2) } }),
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

    it('says the web row has no journey coverage', () => {
      expect(report).toContain('| Web (journey) | no journey coverage on this run |');
    });

    it('does not fall back to the web Vitest figure', () => {
      expect(report).not.toContain('1.0% (1/100)');
    });

    it('keeps the API row', () => {
      expect(report).toContain('| API | 50.0% (5/10) | 50.0% (1/2) |');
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

    it('says the web row has no journey coverage', () => {
      expect(report).toContain('| Web (journey) | no journey coverage on this run |');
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

    it('shows the web row from the journey, with a file it never loaded counted at 0%', () => {
      expect(report).toContain('| Web (journey) | 33.3% (3/9) | 25.0% (1/4) |');
    });

    it("lists the file the journey's coverage didn't see", () => {
      expect(report).toContain('- `apps/web/src/never-run.tsx`');
    });

    it('leaves out a file with no lines', () => {
      expect(report).not.toContain('only-types.ts');
    });
  });

  describe('when some coverage calls failed during the journey', () => {
    let report;
    beforeEach(() => {
      writeJourneySummary({
        'src/main.tsx': fileMetrics(metric(3, 4), metric(1, 2)),
        'src/never-run.tsx': fileMetrics(metric(0, 5), metric(0, 2)),
      });
      writeFile(
        'apps/web/journey-coverage/incomplete.txt',
        'stop coverage: took over 10 s\nsource map missing on disk: login-AbC.js.map\nstop coverage: took over 10 s\n',
      );
      report = runReport();
    });

    it('still writes the report and exits 0', () => {
      expect(result.status).toBe(0);
    });

    it('says the web row is incomplete and gives no total', () => {
      expect(report).toContain('| Web (journey) | incomplete, not a total | incomplete, not a total |');
    });

    it('counts the failed calls', () => {
      expect(report).toContain('3 coverage calls failed, timed out or found no source map');
    });

    it('lists each reason once', () => {
      expect(report.split('- stop coverage: took over 10 s').length).toBe(2);
    });

    it('lists no file as having no line run', () => {
      expect(report).not.toContain('- `apps/web/src/never-run.tsx`');
    });
  });

  describe('when source files changed on the branch', () => {
    let report;

    function git(...gitArguments) {
      spawnSync('git', ['-c', 'user.name=t', '-c', 'user.email=t@example.com', ...gitArguments], { cwd: root });
    }

    beforeEach(() => {
      git('init', '-q', '-b', 'main');
      git('add', '.');
      git('commit', '-q', '-m', 'base');
      git('switch', '-q', '-c', 'work');
      writeFile('apps/web/src/main.tsx', 'changed');
      writeFile('apps/web/src/never-run.tsx', 'export const neverRun = 2;');
      writeFile('apps/api/src/app.ts', 'changed');
      git('add', '.');
      git('commit', '-q', '-m', 'work');
    });

    describe('and no coverage came in at all', () => {
      beforeEach(() => {
        rmSync(path.join(root, 'apps/api/coverage'), { recursive: true });
        rmSync(path.join(root, 'apps/web/coverage'), { recursive: true });
        report = runReportAgainst('main');
      });

      it('says coverage is unavailable for a web file', () => {
        expect(report).toContain('| `apps/web/src/main.tsx` | coverage unavailable on this run |');
      });

      it('says coverage is unavailable for an API file', () => {
        expect(report).toContain('| `apps/api/src/app.ts` | coverage unavailable on this run |');
      });

      it('does not claim that no source file changed', () => {
        expect(report).not.toContain('No source files with coverage changed.');
      });
    });

    describe('and the journey coverage is missing but the API has coverage', () => {
      beforeEach(() => {
        const appFileMetrics = fileMetrics(metric(5, 10), metric(1, 2));
        writeFile(
          'apps/api/coverage/coverage-summary.json',
          JSON.stringify({
            total: { lines: metric(5, 10), branches: metric(1, 2) },
            [path.join(root, 'apps/api/src/app.ts')]: appFileMetrics,
          }),
        );
        report = runReportAgainst('main');
      });

      it('says coverage is unavailable for the web file', () => {
        expect(report).toContain('| `apps/web/src/main.tsx` | coverage unavailable on this run |');
      });

      it('shows the API file from Vitest', () => {
        expect(report).toContain('| `apps/api/src/app.ts` | 50.0% (5/10) | 50.0% (1/2) |');
      });
    });

    describe('and the journey coverage is incomplete', () => {
      beforeEach(() => {
        writeJourneySummary({ 'src/main.tsx': fileMetrics(metric(3, 4), metric(1, 2)) });
        writeFile('apps/web/journey-coverage/incomplete.txt', 'stop coverage: took over 10 s\n');
        report = runReportAgainst('main');
      });

      it('says coverage is unavailable for the web file instead of a figure', () => {
        expect(report).toContain('| `apps/web/src/main.tsx` | coverage unavailable on this run |');
      });
    });

    describe('and a changed web file is in no built chunk', () => {
      beforeEach(() => {
        writeJourneySummary({ 'src/main.tsx': fileMetrics(metric(3, 4), metric(1, 2)) });
        report = runReportAgainst('main');
      });

      it('marks it as not in the production build', () => {
        expect(report).toContain('| `apps/web/src/never-run.tsx` | not in the production build |');
      });
    });

    describe('and the journey ran', () => {
      beforeEach(() => {
        writeJourneySummary({
          'src/main.tsx': fileMetrics(metric(3, 4), metric(1, 2)),
          'src/never-run.tsx': fileMetrics(metric(0, 5), metric(0, 2)),
        });
        report = runReportAgainst('main');
      });

      it('shows the journey figures for a web file it loaded', () => {
        expect(report).toContain('| `apps/web/src/main.tsx` | 75.0% (3/4) | 50.0% (1/2) |');
      });

      it("shows a changed web file the journey's coverage didn't see at 0%", () => {
        expect(report).toContain('| `apps/web/src/never-run.tsx` | 0.0% (0/5) | 0.0% (0/2) |');
      });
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

    it('counts the route file as loaded', () => {
      expect(report).not.toContain('- `apps/web/src/routes/login.tsx`');
    });

    it('counts the lines once', () => {
      expect(report).toContain('| Web (journey) | 75.0% (3/4) |');
    });
  });
});
