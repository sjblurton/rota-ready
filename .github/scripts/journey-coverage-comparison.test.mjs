import { describe, expect, it } from 'vitest';
import { compareMetric, describeChange, movedFiles, NO_NOISE } from './journey-coverage-comparison.mjs';

const metrics = (lines, branches) => ({
  lines: { covered: lines[0], total: lines[1] },
  branches: { covered: branches[0], total: branches[1] },
});

describe('compareMetric', () => {
  describe('when two runs of the same code differ by a few branches', () => {
    it('is not a move at the total level up to the noise', () => {
      const change = compareMetric({
        now: { covered: 5362, total: 7270 },
        before: { covered: 5358, total: 7270 },
        metric: 'branches',
        scope: 'total',
      });
      expect(change.isMoved).toBe(false);
    });

    it('is a move once it passes the noise', () => {
      const change = compareMetric({
        now: { covered: 5363, total: 7270 },
        before: { covered: 5358, total: 7270 },
        metric: 'branches',
        scope: 'total',
      });
      expect(change.isMoved).toBe(true);
    });

    it('is not a move at the file level up to the noise', () => {
      const change = compareMetric({
        now: { covered: 10, total: 20 },
        before: { covered: 13, total: 20 },
        metric: 'branches',
        scope: 'file',
      });
      expect(change.isMoved).toBe(false);
    });
  });

  describe('when one line stops running', () => {
    it('is a drop, because lines show no noise', () => {
      const change = compareMetric({
        now: { covered: 99, total: 100 },
        before: { covered: 100, total: 100 },
        metric: 'lines',
        scope: 'total',
      });
      expect([change.isMoved, change.isDrop]).toEqual([true, true]);
    });
  });

  describe('when the code changed, so the totals differ', () => {
    it('is no move when a few branches differ from the scaled figure', () => {
      const change = compareMetric({
        now: { covered: 5455, total: 7400 },
        before: { covered: 5358, total: 7270 },
        metric: 'branches',
        scope: 'total',
      });
      expect(change.isMoved).toBe(false);
    });

    it('is a move once the figure differs from the scaled one by more than the noise', () => {
      const change = compareMetric({
        now: { covered: 5440, total: 7400 },
        before: { covered: 5358, total: 7270 },
        metric: 'branches',
        scope: 'total',
      });
      expect([change.isMoved, change.isDrop]).toEqual([true, true]);
    });

    it('is a move for a single line, because lines show no noise', () => {
      const change = compareMetric({
        now: { covered: 20, total: 31 },
        before: { covered: 20, total: 30 },
        metric: 'lines',
        scope: 'file',
      });
      expect(change.isMoved).toBe(true);
    });

    it('is no move when the ratio is the same', () => {
      const change = compareMetric({
        now: { covered: 2, total: 4 },
        before: { covered: 1, total: 2 },
        metric: 'lines',
        scope: 'file',
      });
      expect(change.isMoved).toBe(false);
    });
  });
});

describe('describeChange', () => {
  it('says a figure within the noise is the same as main', () => {
    expect(describeChange({ isMoved: false, points: 0.01 })).toBe('same as `main`');
  });

  it('says how far a figure went up', () => {
    expect(describeChange({ isMoved: true, points: 0.43 })).toBe('up 0.4 from `main`');
  });

  it('gives two decimals to a move under a tenth of a point', () => {
    expect(describeChange({ isMoved: true, points: -0.023 })).toBe('down 0.02 from `main`');
  });
});

describe('movedFiles', () => {
  const mainFiles = new Map([
    ['apps/web/src/steady.ts', metrics([10, 10], [4, 4])],
    ['apps/web/src/lost.ts', metrics([10, 10], [4, 4])],
    ['apps/web/src/grown.ts', metrics([10, 10], [0, 0])],
    ['apps/web/src/better.ts', metrics([5, 10], [0, 0])],
  ]);
  const files = new Map([
    ['apps/web/src/steady.ts', metrics([10, 10], [2, 4])],
    ['apps/web/src/lost.ts', metrics([7, 10], [4, 4])],
    ['apps/web/src/grown.ts', metrics([10, 16], [0, 0])],
    ['apps/web/src/better.ts', metrics([9, 10], [0, 0])],
    ['apps/web/src/added.ts', metrics([0, 6], [0, 2])],
  ]);
  let moved;

  function reasonOf(file) {
    return moved.find((entry) => entry.file === file)?.reason;
  }

  it('leaves out a file that only moved by the branch noise', () => {
    moved = movedFiles({ files, mainFiles });
    expect(moved.map(({ file }) => file)).not.toContain('apps/web/src/steady.ts');
  });

  it('puts the files with the most code left unrun first', () => {
    moved = movedFiles({ files, mainFiles });
    expect(moved.map(({ file }) => file)).toEqual([
      'apps/web/src/added.ts',
      'apps/web/src/grown.ts',
      'apps/web/src/lost.ts',
      'apps/web/src/better.ts',
    ]);
  });

  it('names a new file and its unrun code', () => {
    moved = movedFiles({ files, mainFiles });
    expect(reasonOf('apps/web/src/added.ts')).toBe('new file, 6 new lines not run, 2 new branches not run');
  });

  it('names code the tests no longer reach', () => {
    moved = movedFiles({ files, mainFiles });
    expect(reasonOf('apps/web/src/lost.ts')).toBe('3 lines no longer run');
  });

  it('names new code the tests do not reach', () => {
    moved = movedFiles({ files, mainFiles });
    expect(reasonOf('apps/web/src/grown.ts')).toBe('6 new lines not run');
  });

  it('lists a file main measured and this run lacks as removed, with the lines that were run', () => {
    moved = movedFiles({
      files,
      mainFiles: new Map([...mainFiles, ['apps/web/src/gone.ts', metrics([6, 8], [1, 2])]]),
    });
    expect(reasonOf('apps/web/src/gone.ts')).toBe('removed, 6 lines were run');
  });

  it('names code that now runs', () => {
    moved = movedFiles({ files, mainFiles });
    expect(reasonOf('apps/web/src/better.ts')).toBe('4 more lines run');
  });
});

describe('movedFiles with its own noise and branch rule', () => {
  const mainFiles = new Map([['apps/web/src/steady.ts', metrics([10, 10], [4, 4])]]);
  const files = new Map([['apps/web/src/steady.ts', metrics([10, 10], [3, 4])]]);

  it('counts a one-branch drop when the package allows no noise', () => {
    const [moved] = movedFiles({ files, mainFiles, noise: NO_NOISE });
    expect(moved.isDrop).toBe(true);
  });

  it('does not call a branch-only drop a drop when branches are not counted', () => {
    const [moved] = movedFiles({ files, mainFiles, noise: NO_NOISE, doesCountBranchDrops: false });
    expect(moved.isDrop).toBe(false);
  });
});
