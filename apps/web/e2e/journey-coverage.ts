import { setTimeout as delay } from 'node:timers/promises';
import type { Page } from '@playwright/test';
import { CoverageReport, type CoverageReportOptions } from 'monocart-coverage-reports';

const journeyCoverageReportName = 'Journey coverage';

function journeyCoverageDirectory() {
  return process.env.E2E_COVERAGE_DIR;
}

const NOT_COUNTED = /(^|\/)(shadcn\/|routeTree\.gen\.ts$|[^/]+\.d\.ts$|[^/]+\.test\.tsx?$)/;

export function isCountedWebSource(sourcePath: string) {
  const inWebApp = /^(apps\/web\/)?src\//.test(sourcePath);
  return inWebApp && !NOT_COUNTED.test(sourcePath);
}

export function journeyCoverageOptions(outputDir: string): CoverageReportOptions {
  return {
    name: journeyCoverageReportName,
    outputDir,
    entryFilter: { '**/node_modules/**': false, '**/assets/*.js': true },
    sourceFilter: isCountedWebSource,
    sourcePath: (sourcePath) => sourcePath.replace(/tsr-split=.*$/, ''),
    reports: [['raw']],
  };
}

const COVERAGE_CALL_MS = 3_000;

async function withinTime<T>(work: Promise<T>) {
  const stopTimer = new AbortController();
  const timeout = delay(COVERAGE_CALL_MS, undefined, { signal: stopTimer.signal });
  return Promise.race([work, timeout])
    .catch(() => undefined)
    .finally(() => stopTimer.abort());
}

async function takeAndRestart({ page, report, restart }: { page: Page; report: CoverageReport; restart: boolean }) {
  if (page.url() === 'about:blank') return;
  const entries = await withinTime(page.coverage.stopJSCoverage());
  if (entries?.length) await withinTime(report.add(entries));
  if (restart) await withinTime(page.coverage.startJSCoverage({ resetOnNavigation: false }));
}

export async function startJourneyCoverage(page: Page) {
  const outputDir = journeyCoverageDirectory();
  if (!outputDir || page.context().browser()?.browserType().name() !== 'chromium') return;
  const report = new CoverageReport(journeyCoverageOptions(outputDir));
  const started = await withinTime(page.coverage.startJSCoverage({ resetOnNavigation: false }).then(() => true));
  if (!started) return;
  const { goto, reload, close } = {
    goto: page.goto.bind(page),
    reload: page.reload.bind(page),
    close: page.close.bind(page),
  };
  page.goto = async (url, options) => {
    await takeAndRestart({ page, report, restart: true });
    return goto(url, options);
  };
  page.reload = async (options) => {
    await takeAndRestart({ page, report, restart: true });
    return reload(options);
  };
  page.close = async (options) => {
    await takeAndRestart({ page, report, restart: false });
    return close(options);
  };
}
