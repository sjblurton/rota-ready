import type { Browser, BrowserContext, Page } from '@playwright/test';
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
    sourcePath: (sourcePath) => sourcePath.replace(/tsr-split=.*$/, ''),
    reports: [['raw']],
  };
}

type WatchedPage = { record: () => Promise<void>; stop: () => Promise<void> };

type ScriptParsed = { scriptId: string; url: string };

type ScriptCoverage = { scriptId: string; url: string; functions: unknown[] };

const SNAPSHOT_EVERY_MS = 500;

const watchedPages = new WeakMap<Page, WatchedPage>();
const watchedBrowsers = new WeakSet<Browser>();

function isCoverageOn(browser: Browser | null) {
  return Boolean(journeyCoverageDirectory()) && browser?.browserType().name() === 'chromium';
}

async function startRecording({ page, report }: { page: Page; report: CoverageReport }): Promise<WatchedPage> {
  const client = await page.context().newCDPSession(page);
  const sources = new Map<string, Promise<string | undefined>>();
  client.on('Debugger.scriptParsed', ({ scriptId, url }: ScriptParsed) => {
    if (!url.includes('/assets/')) return;
    sources.set(
      scriptId,
      client.send('Debugger.getScriptSource', { scriptId }).then(
        ({ scriptSource }) => scriptSource,
        () => undefined,
      ),
    );
  });
  await client.send('Debugger.enable');
  await client.send('Debugger.setSkipAllPauses', { skip: true });
  await client.send('Profiler.enable');
  await client.send('Profiler.startPreciseCoverage', { callCount: true, detailed: true });

  let queue: Promise<unknown> = Promise.resolve();
  async function takeSnapshot() {
    const { result } = await client.send('Profiler.takePreciseCoverage');
    const entries = await Promise.all(
      (result as ScriptCoverage[])
        .filter(({ scriptId }) => sources.has(scriptId))
        .map(async ({ scriptId, url, functions }) => ({
          url,
          scriptId,
          source: await sources.get(scriptId),
          functions,
        })),
    );
    const readable = entries.filter(({ source }) => source !== undefined);
    if (readable.length > 0) await report.add(readable);
  }
  const record = () => {
    queue = queue.then(takeSnapshot).catch(() => undefined);
    return queue as Promise<void>;
  };
  const timer = setInterval(() => void record(), SNAPSHOT_EVERY_MS);
  client.on('Page.frameStartedNavigating', () => void record());
  client.on('Page.frameRequestedNavigation', () => void record());
  await client.send('Page.enable');
  const stop = async () => {
    clearInterval(timer);
    await record();
  };
  return { record, stop };
}

async function watchPage(page: Page) {
  const outputDir = journeyCoverageDirectory();
  if (!outputDir || watchedPages.has(page)) return;
  const report = new CoverageReport(journeyCoverageOptions(outputDir));
  const watched = await startRecording({ page, report }).catch(() => undefined);
  if (!watched) return;
  watchedPages.set(page, watched);
  const closePage = page.close.bind(page);
  page.close = async (options) => {
    await watched.stop();
    watchedPages.delete(page);
    return closePage(options);
  };
}

function watchContext(context: BrowserContext) {
  context.on('page', (page) => void watchPage(page));
  const closeContext = context.close.bind(context);
  context.close = async (options) => {
    await Promise.all(context.pages().map((page) => watchedPages.get(page)?.stop()));
    return closeContext(options);
  };
}

export function watchJourneyCoverage(browser: Browser) {
  if (!isCoverageOn(browser) || watchedBrowsers.has(browser)) return;
  watchedBrowsers.add(browser);
  const newContext = browser.newContext.bind(browser);
  browser.newContext = async (options) => {
    const context = await newContext(options);
    watchContext(context);
    return context;
  };
  const newPage = browser.newPage.bind(browser);
  browser.newPage = async (options) => {
    const page = await newPage(options);
    await watchPage(page);
    return page;
  };
}
