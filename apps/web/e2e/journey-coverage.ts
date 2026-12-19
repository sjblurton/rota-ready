import type { Page } from '@playwright/test';
import { CoverageReport, type CoverageReportOptions } from 'monocart-coverage-reports';

const journeyCoverageReportName = 'Journey coverage';

function journeyCoverageDirectory() {
  return process.env.E2E_COVERAGE_DIR;
}

const NOT_COUNTED = /(^|\/)(shadcn\/|routeTree\.gen\.ts$|[^/]+\.d\.ts$)/;

function isWebSource(sourcePath: string) {
  const inWebApp = /^(apps\/web\/)?src\//.test(sourcePath);
  return inWebApp && !NOT_COUNTED.test(sourcePath);
}

export function journeyCoverageOptions(outputDir: string): CoverageReportOptions {
  return {
    name: journeyCoverageReportName,
    outputDir,
    entryFilter: { '**/node_modules/**': false, '**/assets/*.js': true },
    sourceFilter: isWebSource,
    reports: [['raw']],
  };
}

async function recordPageCoverage(page: Page, report: CoverageReport) {
  const entries = await page.coverage.stopJSCoverage();
  await report.add(entries);
}

export async function startJourneyCoverage(page: Page) {
  const outputDir = journeyCoverageDirectory();
  if (!outputDir || page.context().browser()?.browserType().name() !== 'chromium') return;
  const report = new CoverageReport(journeyCoverageOptions(outputDir));
  const started = await page.coverage.startJSCoverage({ resetOnNavigation: false }).then(
    () => true,
    () => false,
  );
  if (!started) return;
  const closePage = page.close.bind(page);
  page.close = async (options) => {
    await recordPageCoverage(page, report).catch(() => undefined);
    return closePage(options);
  };
}
