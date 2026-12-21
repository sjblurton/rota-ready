import { compareMetric, describeChange } from './journey-coverage-comparison.mjs';
import { describeMainCommit } from './journey-coverage-main.mjs';
import { mainTotalsOf } from './ci-report-measures.mjs';

export function formatPercent({ covered, total }) {
  if (total === 0) {
    return 'n/a';
  }
  return `${((covered / total) * 100).toFixed(1)}%`;
}

function change({ measure, metric }) {
  return compareMetric({
    now: measure.totals[metric],
    before: mainTotalsOf(measure.mainFiles)[metric],
    metric,
    scope: 'total',
    noise: measure.noise,
  });
}

function figure({ measure, metric }) {
  const shown = `${formatPercent(measure.totals[metric])} ${metric}`;
  if (metric === 'branches' && !measure.doesCountBranchDrops) {
    return `${shown}, counting the React Compiler's checks`;
  }
  if (!measure.mainFiles) {
    return shown;
  }
  return `${shown} (${describeChange(change({ measure, metric }))})`;
}

function measureLine({ measure, label = measure.name }) {
  return `- ${label}: ${figure({ measure, metric: 'lines' })}, ${figure({ measure, metric: 'branches' })}`;
}

function journeyLine({ measure, journey }) {
  if (!journey) {
    return '- Web (journey): no journey coverage on this run';
  }
  if (!measure.isMeasured) {
    return `- Web (journey): incomplete, so no total (${journey.incomplete.length} coverage calls failed). Run the CI again.`;
  }
  return measureLine({ measure, label: 'Web (journey)' });
}

function lineOf({ measure, journey }) {
  if (measure.name === 'Web') {
    return journeyLine({ measure, journey });
  }
  if (!measure.isMeasured) {
    return `- ${measure.name}: didn't run`;
  }
  return measureLine({ measure });
}

const REASONS_SHOWN = 3;

function reasonLines(journey) {
  const reasons = [...new Set(journey.incomplete)].toSorted().slice(0, REASONS_SHOWN);
  return ['', '<details><summary>Why</summary>', '', ...reasons.map((reason) => `- ${reason}`), '', '</details>'];
}

function commitLines({ measures, main, mainPackages, baseSha }) {
  const web = measures.find(({ name }) => name === 'Web');
  const hasPackages = measures.some(({ name, isMeasured }) => name !== 'Web' && isMeasured);
  const missing = [
    web.isMeasured && !main && 'Nothing to compare the web row with: `main` has no saved journey coverage.',
    hasPackages &&
      !mainPackages &&
      'Nothing to compare the API and package rows with: `main` has no saved package coverage.',
  ].filter(Boolean);
  const isBoth = main && web.isMeasured && mainPackages && hasPackages;
  const isSame = isBoth && main.commit === mainPackages.commit;
  const subjects = isBoth && !isSame ? { web: 'The web row is', packages: 'The API and package rows are' } : {};
  const compared = [
    main && web.isMeasured && describeMainCommit({ commit: main.commit, baseSha, subject: subjects.web }),
    mainPackages &&
      hasPackages &&
      !isSame &&
      describeMainCommit({ commit: mainPackages.commit, baseSha, subject: subjects.packages }),
  ].filter(Boolean);
  return [...missing, ...compared];
}

function joined(names) {
  if (names.length < 2) {
    return names.join('');
  }
  return `${names.slice(0, -1).join(', ')} and ${names.at(-1)}`;
}

function hasDropped(measure) {
  if (!measure.isMeasured || !measure.mainFiles) {
    return false;
  }
  const metrics = measure.doesCountBranchDrops ? ['lines', 'branches'] : ['lines'];
  return metrics.some((metric) => change({ measure, metric }).isDrop);
}

export function dropWarningLines({ measures }) {
  const dropped = measures.filter(hasDropped).map(({ name }) => name);
  if (dropped.length === 0) {
    return [];
  }
  return [`**Warning: coverage dropped from \`main\` in ${joined(dropped)}.** The files behind it are below.`, ''];
}

export function coverageLines({ measures, journey, main, mainPackages, baseSha }) {
  const comparison = commitLines({ measures, main, mainPackages, baseSha });
  return [
    ...measures.map((measure) => lineOf({ measure, journey })),
    ...(journey?.incomplete.length > 0 ? reasonLines(journey) : []),
    ...comparison.flatMap((line) => ['', line]),
  ];
}
