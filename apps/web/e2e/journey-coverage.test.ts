import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { readCoverageFailures, withinTime } from './journey-coverage.ts';

describe('a coverage call', () => {
  let outputDirectory: string;

  beforeEach(() => {
    const systemTemporaryDirectory = tmpdir();
    outputDirectory = path.join(mkdtempSync(path.join(systemTemporaryDirectory, 'journey-coverage-')), 'out');
  });

  afterEach(() => {
    rmSync(`${outputDirectory}-failures`, { recursive: true, force: true });
  });

  describe('when it never finishes', () => {
    let result: unknown;
    beforeEach(async () => {
      result = await withinTime(outputDirectory, 'take coverage', () => new Promise<boolean>(() => {}));
    });

    it('gives up without throwing', () => {
      expect(result).toBeUndefined();
    });

    it('writes down that it timed out', () => {
      expect(readCoverageFailures(outputDirectory)).toEqual(['take coverage: took over 2 s']);
    });
  });

  describe('when it throws', () => {
    let result: unknown;
    beforeEach(async () => {
      result = await withinTime(outputDirectory, 'take coverage', () => {
        throw new Error('no chunk on disk');
      });
    });

    it('gives up without throwing', () => {
      expect(result).toBeUndefined();
    });

    it('writes down why', () => {
      expect(readCoverageFailures(outputDirectory)).toEqual(['take coverage: no chunk on disk']);
    });
  });

  describe('when it finishes in time', () => {
    it('returns its result and writes nothing down', async () => {
      const result = await withinTime(outputDirectory, 'take coverage', () => Promise.resolve(true));
      expect([result, readCoverageFailures(outputDirectory)]).toEqual([true, []]);
    });
  });
});
