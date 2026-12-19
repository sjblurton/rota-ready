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
    result = spawnSync('node', [script, 'origin/main', 'ci-report.md'], { cwd: root, encoding: 'utf8' });
    return readFileSync(path.join(root, 'ci-report.md'), 'utf8');
  }

  beforeEach(() => {
    root = mkdtempSync(path.join(tmpdir(), 'ci-report-'));
    writeFile('apps/web/src/main.tsx', '');
    writeFile('apps/web/src/never-run.tsx', '');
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
      });
      report = runReport();
    });

    it('shows the web row from the journey, summed over the source files', () => {
      expect(report).toContain('| Web (journey) | 75.0% (3/4) | 50.0% (1/2) |');
    });

    it('lists the file the journey never loaded', () => {
      expect(report).toContain('- `apps/web/src/never-run.tsx`');
    });

    it('leaves out shadcn files, type files and tests', () => {
      expect(report).not.toMatch(/- `apps\/web\/src\/(shadcn|types\.d|main\.test)/);
    });
  });
});
