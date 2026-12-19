import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { readCoverageFailures, withinTime } from './journey-coverage.ts';

describe('a coverage call', () => {
  let outputDir: string;

  beforeEach(() => {
    outputDir = join(mkdtempSync(join(tmpdir(), 'journey-coverage-')), 'out');
  });

  afterEach(() => {
    rmSync(`${outputDir}-failures`, { recursive: true, force: true });
  });

  describe('when it never finishes', () => {
    let result: unknown;
    beforeEach(async () => {
      result = await withinTime(outputDir, 'take coverage', () => new Promise<boolean>(() => {}));
    });

    it('gives up without throwing', () => {
      expect(result).toBeUndefined();
    });

    it('writes down that it timed out', () => {
      expect(readCoverageFailures(outputDir)).toEqual(['take coverage: took over 2 s']);
    });
  });

  describe('when it throws', () => {
    let result: unknown;
    beforeEach(async () => {
      result = await withinTime(outputDir, 'take coverage', () => {
        throw new Error('no chunk on disk');
      });
    });

    it('gives up without throwing', () => {
      expect(result).toBeUndefined();
    });

    it('writes down why', () => {
      expect(readCoverageFailures(outputDir)).toEqual(['take coverage: no chunk on disk']);
    });
  });

  describe('when it finishes in time', () => {
    it('returns its result and writes nothing down', async () => {
      const result = await withinTime(outputDir, 'take coverage', () => Promise.resolve(true));
      expect([result, readCoverageFailures(outputDir)]).toEqual([true, []]);
    });
  });
});
