import { describe, expect, it } from 'vitest';
import { judgeTestFileTimes, verdict } from './test-file-times.mjs';

const times = [
  ...['a', 'b', 'c', 'd', 'e'].map((name) => ({ file: `${name}.test.ts`, seconds: 1 })),
  { file: 'slow.test.ts', seconds: 9 },
];

function slowVerdict(changedFiles) {
  return judgeTestFileTimes(times, changedFiles).files.find(({ file }) => file === 'slow.test.ts');
}

describe('judgeTestFileTimes', () => {
  describe('when a pull request changes a file over the limit', () => {
    it('fails it', () => {
      expect(slowVerdict(new Set(['slow.test.ts'])).verdict).toBe(verdict.fail);
    });
  });

  describe('when a pull request leaves a file over the limit alone', () => {
    it('only warns, and still says it is over the limit', () => {
      const slow = slowVerdict(new Set(['other.ts']));
      expect(slow).toMatchObject({ verdict: verdict.warn, isOverLimit: true });
    });
  });

  describe('when there is no pull request, as on main', () => {
    it('only warns', () => {
      expect(slowVerdict().verdict).toBe(verdict.warn);
    });
  });
});
