import { MOVED_FILES_SHOWN, movedFiles } from './journey-coverage-comparison.mjs';
import { formatPercent } from './ci-report-coverage.mjs';

function figures({ metrics }) {
  return `${formatPercent(metrics.lines)} / ${formatPercent(metrics.branches)}`;
}

function row({ file, before, now, reason, isRemoved }) {
  const nowCell = isRemoved ? 'removed' : figures({ metrics: now });
  return `| \`${file}\` | ${figures({ metrics: before })} | ${nowCell} | ${reason} |`;
}

export function lessCoverageLines({ journey, main }) {
  if (!main || journey?.incomplete.length !== 0) {
    return [];
  }
  const dropped = movedFiles({ files: journey.files, mainFiles: main.files }).filter(({ isDrop }) => isDrop);
  if (dropped.length === 0) {
    return [];
  }
  const left = dropped.length - MOVED_FILES_SHOWN;
  return [
    '### Less coverage than `main`',
    '',
    'Web files, lines / branches.',
    '',
    '| File | Before | Now | Why |',
    '|---|---|---|---|',
    ...dropped.slice(0, MOVED_FILES_SHOWN).map(row),
    ...(left > 0 ? ['', `and ${left} more.`] : []),
    '',
  ];
}
