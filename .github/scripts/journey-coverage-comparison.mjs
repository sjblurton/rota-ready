export const NOISE = {
  lines: { total: 0, file: 0 },
  branches: { total: 4, file: 3 },
};

export const NO_NOISE = {
  lines: { total: 0, file: 0 },
  branches: { total: 0, file: 0 },
};

export const MOVED_FILES_SHOWN = 15;

const NOTHING = { covered: 0, total: 0 };
const NO_METRICS = { lines: NOTHING, branches: NOTHING };

function ratio({ covered, total }) {
  if (total === 0) {
    return 0;
  }
  return covered / total;
}

function hasMoved({ now, before, allowedCoveredChange }) {
  if (before.total === 0) {
    return now.total > 0;
  }
  const scaledChange = Math.abs(now.covered * before.total - before.covered * now.total);
  return scaledChange > allowedCoveredChange * before.total;
}

export function compareMetric({ now, before, metric, scope, noise = NOISE }) {
  const isMoved = hasMoved({ now, before, allowedCoveredChange: noise[metric][scope] });
  const points = (ratio(now) - ratio(before)) * 100;
  return { isMoved, points, isDrop: isMoved && points < 0 };
}

export function describeChange({ isMoved, points }) {
  if (!isMoved) {
    return 'same as `main`';
  }
  const size = Math.abs(points);
  const shown = size.toFixed(size < 0.1 ? 2 : 1);
  return `${points < 0 ? 'down' : 'up'} ${shown} from \`main\``;
}

function unrun({ covered, total }) {
  return total - covered;
}

function describeMetric({ now, before, unit }) {
  const lost = Math.max(0, before.covered - now.covered);
  const newUnrun = unrun(now) - unrun(before) - lost;
  const gained = Math.max(0, now.covered - before.covered);
  const parts = [];
  if (newUnrun > 0) {
    parts.push(`${newUnrun} new ${unit} not run`);
  }
  if (lost > 0) {
    parts.push(`${lost} ${unit} no longer run`);
  }
  if (gained > 0) {
    parts.push(`${gained} more ${unit} run`);
  }
  return parts;
}

function describeFile({ now, before, isNewFile }) {
  const parts = [
    ...describeMetric({ now: now.lines, before: before.lines, unit: 'lines' }),
    ...describeMetric({ now: now.branches, before: before.branches, unit: 'branches' }),
  ];
  if (isNewFile) {
    return ['new file', ...parts].join(', ');
  }
  return parts.join(', ');
}

function unrunIncrease({ now, before }) {
  return unrun(now.lines) - unrun(before.lines) + unrun(now.branches) - unrun(before.branches);
}

function removedFiles({ files, mainFiles }) {
  return [...mainFiles]
    .filter(([file, before]) => !files.has(file) && before.lines.total + before.branches.total > 0)
    .map(([file, before]) => ({
      file,
      before,
      isRemoved: true,
      isDrop: true,
      increase: before.lines.covered,
      reason: `removed, ${before.lines.covered} lines were run`,
    }));
}

export function movedFiles({ files, mainFiles, noise = NOISE, doesCountBranchDrops = true }) {
  const moved = removedFiles({ files, mainFiles });
  for (const [file, now] of files) {
    const before = mainFiles.get(file) ?? NO_METRICS;
    const lines = compareMetric({ now: now.lines, before: before.lines, metric: 'lines', scope: 'file', noise });
    const branches = compareMetric({
      now: now.branches,
      before: before.branches,
      metric: 'branches',
      scope: 'file',
      noise,
    });
    if (lines.isMoved || branches.isMoved) {
      moved.push({
        file,
        now,
        before,
        isDrop: lines.isDrop || (doesCountBranchDrops && branches.isDrop),
        increase: unrunIncrease({ now, before }),
        reason: describeFile({ now, before, isNewFile: !mainFiles.has(file) }),
      });
    }
  }
  return moved.toSorted((first, second) => second.increase - first.increase || first.file.localeCompare(second.file));
}
