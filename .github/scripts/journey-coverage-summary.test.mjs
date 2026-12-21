import { spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

const script = path.join(import.meta.dirname, 'journey-coverage-summary.mjs');

const metric = (covered, total) => ({ covered, total, skipped: 0, pct: 0 });

describe('journey-coverage-summary', () => {
  let root;
  let result;

  function writeJourney(files) {
    const directory = path.join(root, 'apps/web/journey-coverage');
    mkdirSync(directory, { recursive: true });
    writeFileSync(path.join(directory, 'coverage-summary.json'), JSON.stringify(files));
  }

  function summarise() {
    result = spawnSync('node', [script, 'summary.json', 'abc123'], { cwd: root, encoding: 'utf8' });
  }

  beforeEach(() => {
    root = mkdtempSync(path.join(tmpdir(), 'journey-summary-'));
  });

  afterEach(() => {
    rmSync(root, { recursive: true, force: true });
  });

  describe('when the journey coverage is whole', () => {
    beforeEach(() => {
      writeJourney({
        total: { lines: metric(9, 9), branches: metric(9, 9) },
        'src/main.tsx': { lines: metric(3, 4), branches: metric(1, 2) },
        'src/login.tsxtsr-split=component': { lines: metric(2, 3), branches: metric(0, 0) },
      });
      summarise();
    });

    it('writes the commit and each web file with only its counts', () => {
      const summaryFile = path.join(root, 'summary.json');
      expect(JSON.parse(readFileSync(summaryFile, 'utf8'))).toEqual({
        commit: 'abc123',
        files: {
          'apps/web/src/main.tsx': { lines: { covered: 3, total: 4 }, branches: { covered: 1, total: 2 } },
          'apps/web/src/login.tsx': { lines: { covered: 2, total: 3 }, branches: { covered: 0, total: 0 } },
        },
      });
    });
  });

  describe('when some coverage calls failed', () => {
    beforeEach(() => {
      writeJourney({ 'src/main.tsx': { lines: metric(3, 4), branches: metric(1, 2) } });
      const notes = path.join(root, 'apps/web/journey-coverage/incomplete.txt');
      writeFileSync(notes, 'stop coverage: took over 10 s\n');
      summarise();
    });

    it('fails, so main saves no summary from a partial run', () => {
      expect(result.status).toBe(1);
    });
  });
});
