import { compareMetric } from './journey-coverage-comparison.mjs';
import { sumMetric } from './journey-coverage.mjs';

export function formatPercent({ covered, total }) {
  if (total === 0) {
    return 'n/a';
  }
  return `${((covered / total) * 100).toFixed(1)}%`;
}

function packageLine({ name, summary }) {
  if (!summary) {
    return `- ${name}: didn't run`;
  }
  return `- ${name}: ${formatPercent(summary.total.lines)} lines, ${formatPercent(summary.total.branches)} branches`;
}

function mainTotalsOf(mainFiles) {
  const files = [...mainFiles.values()];
  return { lines: sumMetric(files, 'lines'), branches: sumMetric(files, 'branches') };
}

function journeyLine({ journey }) {
  if (!journey) {
    return '- Web (journey): no journey coverage on this run';
  }
  if (journey.incomplete.length > 0) {
    return `- Web (journey): incomplete, so no total (${journey.incomplete.length} coverage calls failed). Run the CI again.`;
  }
  return `- Web (journey): ${formatPercent(journey.lines)} lines`;
}

const REASONS_SHOWN = 3;

function reasonLines(journey) {
  const reasons = [...new Set(journey.incomplete)].toSorted().slice(0, REASONS_SHOWN);
  return ['', '<details><summary>Why</summary>', '', ...reasons.map((reason) => `- ${reason}`), '', '</details>'];
}

export function dropWarningLines({ journey, main }) {
  if (!main || journey?.incomplete.length !== 0) {
    return [];
  }
  const mainTotals = mainTotalsOf(main.files);
  const hasDropped = ['lines', 'branches'].some(
    (metric) => compareMetric({ now: journey[metric], before: mainTotals[metric], metric, scope: 'total' }).isDrop,
  );
  if (!hasDropped) {
    return [];
  }
  return ['**Warning: web coverage dropped from `main`.** The files behind it are below.', ''];
}

export function coverageLines({ summaries, journey }) {
  return [
    packageLine(summaries[0]),
    journeyLine({ journey }),
    ...summaries.slice(1).map(packageLine),
    ...(journey?.incomplete.length > 0 ? reasonLines(journey) : []),
  ];
}
