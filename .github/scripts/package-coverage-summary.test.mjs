import { spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

const script = path.join(import.meta.dirname, 'package-coverage-summary.mjs');
const COMMIT = 'c'.repeat(40);
const metric = (covered, total) => ({ covered, total, skipped: 0, pct: 0 });

describe('package-coverage-summary', () => {
  let root;
  let result;

  function writeSummary(directory, summary) {
    mkdirSync(path.join(root, directory, 'coverage'), { recursive: true });
    writeFileSync(path.join(root, directory, 'coverage/coverage-summary.json'), JSON.stringify(summary));
  }

  function summarise() {
    result = spawnSync('node', [script, 'out.json', COMMIT], { cwd: root, encoding: 'utf8' });
  }

  beforeEach(() => {
    root = mkdtempSync(path.join(tmpdir(), 'package-coverage-summary-'));
  });

  afterEach(() => {
    rmSync(root, { recursive: true, force: true });
  });

  describe('when two packages have coverage', () => {
    beforeEach(() => {
      writeSummary('apps/api', {
        total: { lines: metric(9, 9), branches: metric(1, 1) },
        '/home/runner/work/rota-ready/rota-ready/apps/api/src/users.ts': {
          lines: metric(3, 4),
          branches: metric(1, 2),
        },
      });
      writeSummary('packages/shared', {
        total: { lines: metric(1, 1), branches: metric(0, 0) },
        '/home/runner/work/rota-ready/rota-ready/packages/shared/src/dates.ts': {
          lines: metric(1, 1),
          branches: metric(0, 0),
        },
      });
      summarise();
    });

    it('keeps each file under its package, by repository path, with covered and total only', () => {
      const saved = JSON.parse(readFileSync(path.join(root, 'out.json'), 'utf8'));
      expect(saved).toEqual({
        commit: COMMIT,
        packages: {
          'apps/api': {
            'apps/api/src/users.ts': { lines: { covered: 3, total: 4 }, branches: { covered: 1, total: 2 } },
          },
          'packages/shared': {
            'packages/shared/src/dates.ts': { lines: { covered: 1, total: 1 }, branches: { covered: 0, total: 0 } },
          },
        },
      });
    });
  });

  describe('when no package has coverage', () => {
    beforeEach(() => {
      summarise();
    });

    it('fails, so main saves nothing to compare with', () => {
      expect(result.status).not.toBe(0);
    });
  });
});
