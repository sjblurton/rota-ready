import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { recordFinishedRun } from './finished-run.ts';

let outFolder: string;

const record = () => path.join(outFolder, 'reviewed-commit.txt');

const reviewThatReports = (report: string) => () => {
  writeFileSync(path.join(outFolder, 'report.md'), report);
  return Promise.resolve();
};

beforeEach(() => {
  outFolder = mkdtempSync(path.join(tmpdir(), 'finished-run-'));
});

afterEach(() => {
  rmSync(outFolder, { recursive: true, force: true });
});

describe('when a run ends with every screen reported', () => {
  beforeEach(async () => {
    await recordFinishedRun({ outFolder, commit: 'abc123', review: reviewThatReports('✅ **Staff:** clear\n') });
  });

  it('records the commit it saw', () => {
    expect(readFileSync(record(), 'utf8')).toBe('abc123\n');
  });
});

describe('when a run ends with a screen never reported', () => {
  const line = '❔ **Staff:** not checked. The reviewer never reported on it.';
  let unreported: string[];

  beforeEach(async () => {
    unreported = await recordFinishedRun({ outFolder, commit: 'abc123', review: reviewThatReports(`${line}\n`) });
  });

  it('returns the unreported line', () => {
    expect(unreported).toEqual([line]);
  });

  it('records nothing', () => {
    expect(existsSync(record())).toBe(false);
  });
});

describe('when the reviewer fails or runs out of time', () => {
  let run: Promise<unknown>;

  beforeEach(async () => {
    const review = () => {
      writeFileSync(path.join(outFolder, 'report.md'), '✅ **Staff:** clear\n');
      return Promise.reject(new Error('The reviewer ended with exit code null'));
    };
    run = recordFinishedRun({ outFolder, commit: 'abc123', review });
    await run.catch(() => null);
  });

  it('passes the failure on', async () => {
    await expect(run).rejects.toThrow('exit code');
  });

  it('records nothing', () => {
    expect(existsSync(record())).toBe(false);
  });
});
