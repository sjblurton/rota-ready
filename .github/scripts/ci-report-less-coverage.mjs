import { MOVED_FILES_SHOWN, movedFiles } from './journey-coverage-comparison.mjs';
import { formatPercent } from './ci-report-coverage.mjs';
import { shortNames } from './ci-report-file-names.mjs';

function figures({ metrics }) {
  return `${formatPercent(metrics.lines)} / ${formatPercent(metrics.branches)}`;
}

function row({ before, now, reason, isRemoved, name }) {
  const nowCell = isRemoved ? 'removed' : figures({ metrics: now });
  return `| \`${name}\` | ${figures({ metrics: before })} | ${nowCell} | ${reason} |`;
}

function droppedFiles(measures) {
  return measures
    .filter(({ isMeasured, mainFiles }) => isMeasured && mainFiles)
    .flatMap(({ files, mainFiles, noise, doesCountBranchDrops }) =>
      movedFiles({ files, mainFiles, noise, doesCountBranchDrops }).filter(({ isDrop }) => isDrop),
    )
    .toSorted((first, second) => second.increase - first.increase || first.file.localeCompare(second.file));
}

export function lessCoverageLines({ measures }) {
  const dropped = droppedFiles(measures);
  if (dropped.length === 0) {
    return [];
  }
  const shown = dropped.slice(0, MOVED_FILES_SHOWN);
  const names = shortNames(shown.map(({ file }) => file));
  const left = dropped.length - MOVED_FILES_SHOWN;
  return [
    '### Less coverage than `main`',
    '',
    'Lines / branches. A web file is listed when its lines dropped.',
    '',
    '| File | Before | Now | Why |',
    '|---|---|---|---|',
    ...shown.map((file) => row({ ...file, name: names.get(file.file) })),
    ...(left > 0 ? ['', `and ${left} more.`] : []),
    '',
  ];
}
