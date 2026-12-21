import { compareMetric, movedFiles } from './journey-coverage-comparison.mjs';
import { mainTotalsOf } from './ci-report-measures.mjs';

const METRICS = ['lines', 'branches'];

export function hasTotalDropped(measure) {
  if (!measure.isMeasured || !measure.mainFiles) {
    return false;
  }
  const before = mainTotalsOf(measure.mainFiles);
  const counted = measure.doesCountBranchDrops ? METRICS : ['lines'];
  return counted.some(
    (metric) =>
      compareMetric({
        now: measure.totals[metric],
        before: before[metric],
        metric,
        scope: 'total',
        noise: measure.noise,
      }).isDrop,
  );
}

function baseName(file) {
  return file.split('/').at(-1);
}

function isSameFigures({ first, second }) {
  return METRICS.every(
    (metric) => first[metric].covered === second[metric].covered && first[metric].total === second[metric].total,
  );
}

function withoutMoves({ removed, added }) {
  const unmatchedAdded = [...added];
  const unmatchedRemoved = removed.filter(({ file, before }) => {
    const index = unmatchedAdded.findIndex(
      ([addedFile, now]) => baseName(addedFile) === baseName(file) && isSameFigures({ first: before, second: now }),
    );
    if (index === -1) {
      return true;
    }
    unmatchedAdded.splice(index, 1);
    return false;
  });
  return { removed: unmatchedRemoved, added: unmatchedAdded };
}

function unrun({ covered, total }) {
  return total - covered;
}

function hasUnrun({ now, measure }) {
  if (unrun(now.lines) > 0) {
    return true;
  }
  return measure.doesCountBranchDrops && unrun(now.branches) > 0;
}

function newFileRow({ measure, file, now }) {
  const parts = [
    now.lines.total > 0 && `${now.lines.covered} of ${now.lines.total} lines run`,
    measure.doesCountBranchDrops &&
      now.branches.total > 0 &&
      `${now.branches.covered} of ${now.branches.total} branches run`,
  ].filter(Boolean);
  const unrunBranches = measure.doesCountBranchDrops ? unrun(now.branches) : 0;
  return {
    file,
    now,
    isNew: true,
    isDrop: true,
    increase: unrun(now.lines) + unrunBranches,
    reason: ['new', ...parts].join(', '),
  };
}

function droppedOf(measure) {
  const { files, mainFiles, noise, doesCountBranchDrops } = measure;
  const moved = movedFiles({ files, mainFiles, noise, doesCountBranchDrops }).filter(({ isDrop }) => isDrop);
  const added = [...files].filter(([file]) => !mainFiles.has(file));
  const { removed, added: newFiles } = withoutMoves({ removed: moved.filter(({ isRemoved }) => isRemoved), added });
  const changed = moved.filter(({ isRemoved }) => !isRemoved);
  const listedNew = hasTotalDropped(measure)
    ? newFiles.filter(([, now]) => hasUnrun({ now, measure })).map(([file, now]) => newFileRow({ measure, file, now }))
    : [];
  return [...changed, ...removed, ...listedNew];
}

export function droppedFiles(measures) {
  return measures
    .filter(({ isMeasured, mainFiles }) => isMeasured && mainFiles)
    .flatMap(droppedOf)
    .toSorted((first, second) => second.increase - first.increase || first.file.localeCompare(second.file));
}
