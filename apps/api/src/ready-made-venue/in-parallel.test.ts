import { beforeEach, describe, expect, it } from 'vitest';
import { inParallel } from './in-parallel.js';

const SLOW_MS = 60;

describe("doing the Venue builder's writes in parallel", () => {
  let running: number;
  let mostRunning: number;
  let finished: number[];

  function task(id: number, { ms, fails }: { ms: number; fails?: boolean }) {
    return async () => {
      running += 1;
      mostRunning = Math.max(mostRunning, running);
      await new Promise((resolve) => setTimeout(resolve, ms));
      running -= 1;
      finished.push(id);
      if (fails) {
        throw new Error(`task ${id} failed`);
      }
      return id;
    };
  }

  beforeEach(() => {
    running = 0;
    mostRunning = 0;
    finished = [];
  });

  describe('when twenty writes all succeed', () => {
    let results: number[];

    beforeEach(async () => {
      results = await inParallel(Array.from({ length: 20 }, (_, id) => task(id, { ms: 5 })));
    });

    it('returns their results in order', () => {
      expect(results).toEqual(Array.from({ length: 20 }, (_, id) => id));
    });

    it('never runs more than four at once', () => {
      expect(mostRunning).toBe(4);
    });
  });

  describe('when one write fails while the others are still running', () => {
    let failure: unknown;
    let finishedBeforeItThrew: number;

    beforeEach(async () => {
      failure = await inParallel([task(0, { ms: 1, fails: true }), task(1, { ms: SLOW_MS }), task(2, { ms: SLOW_MS })])
        .then(() => null)
        .catch((error: unknown) => error);
      finishedBeforeItThrew = finished.length;
    });

    it('throws the failure', () => {
      expect(String(failure)).toContain('task 0 failed');
    });

    it('throws only once every other write has finished', () => {
      expect(finishedBeforeItThrew).toBe(3);
    });
  });
});
