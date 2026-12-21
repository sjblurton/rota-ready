import { NOISE, NO_NOISE } from './journey-coverage-comparison.mjs';
import { sumMetric } from './journey-coverage.mjs';
import { packageFiles } from './ci-report-vitest-coverage.mjs';

const API_NOISE = {
  lines: { total: 2, file: 1 },
  branches: { total: 3, file: 2 },
};

const noiseByDirectory = {
  'apps/api': API_NOISE,
  'packages/shared': NO_NOISE,
  'packages/eslint-config': NO_NOISE,
};

function journeyTotalsOf({ lines, branches }) {
  return {
    lines: { covered: lines.covered, total: lines.total },
    branches: { covered: branches.covered, total: branches.total },
  };
}

function mainFilesOf({ mainPackages, dir }) {
  const files = mainPackages?.files.get(dir);
  return files?.size > 0 ? files : undefined;
}

function packageMeasure({ name, dir, summary }, mainPackages) {
  if (!summary) {
    return { name, isMeasured: false };
  }
  const files = packageFiles({ summary, dir });
  return {
    name,
    isMeasured: true,
    totals: mainTotalsOf(files),
    files,
    mainFiles: mainFilesOf({ mainPackages, dir }),
    noise: noiseByDirectory[dir],
    doesCountBranchDrops: true,
  };
}

function webMeasure({ journey, main }) {
  if (journey?.incomplete.length !== 0) {
    return { name: 'Web', isMeasured: false };
  }
  return {
    name: 'Web',
    isMeasured: true,
    totals: journeyTotalsOf(journey),
    files: journey.files,
    mainFiles: main?.files,
    noise: NOISE,
    doesCountBranchDrops: false,
  };
}

export function measuresOf({ summaries, journey, main, mainPackages }) {
  const [api, ...others] = summaries.map((measuredPackage) => packageMeasure(measuredPackage, mainPackages));
  return [api, webMeasure({ journey, main }), ...others];
}

export function mainTotalsOf(mainFiles) {
  const files = [...mainFiles.values()];
  return { lines: sumMetric(files, 'lines'), branches: sumMetric(files, 'branches') };
}
