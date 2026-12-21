import { MOVED_FILES_SHOWN } from './journey-coverage-comparison.mjs';
import { droppedFiles } from './ci-report-dropped-files.mjs';
import { formatPercent } from './ci-report-coverage.mjs';
import { shortNames } from './ci-report-file-names.mjs';

function figures({ metrics }) {
  return `${formatPercent(metrics.lines)} / ${formatPercent(metrics.branches)}`;
}

function row({ before, now, reason, isRemoved, isNew, name }) {
  const beforeCell = isNew ? 'new' : figures({ metrics: before });
  const nowCell = isRemoved ? 'removed' : figures({ metrics: now });
  return `| \`${name}\` | ${beforeCell} | ${nowCell} | ${reason} |`;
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
