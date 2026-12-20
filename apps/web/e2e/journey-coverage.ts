import { randomUUID } from 'node:crypto';
import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import type { CDPSession, Page } from '@playwright/test';
import { CoverageReport, type CoverageReportOptions } from 'monocart-coverage-reports';

const journeyCoverageReportName = 'Journey coverage';
const COVERAGE_CALL_MS = 2000;

export const builtAssetsDirectory = fileURLToPath(new URL('../dist/assets/', import.meta.url));

function journeyCoverageDirectory() {
  return process.env.E2E_COVERAGE_DIR;
}

function failuresDirectory(outputDirectory: string) {
  return `${outputDirectory}-failures`;
}

export function recordCoverageFailure(outputDirectory: string, what: string) {
  mkdirSync(failuresDirectory(outputDirectory), { recursive: true });
  writeFileSync(path.join(failuresDirectory(outputDirectory), `${randomUUID()}.txt`), what);
}

export function readCoverageFailures(outputDirectory: string) {
  const directory = failuresDirectory(outputDirectory);
  if (!existsSync(directory)) {
    return [];
  }
  return readdirSync(directory).map((name) => readFileSync(path.join(directory, name), 'utf8'));
}

const NOT_COUNTED = /(^|\/)(shadcn\/|routeTree\.gen\.ts$|[^/]+\.d\.ts$|[^/]+\.test\.tsx?$)/;

function isCountedWebSource(sourcePath: string) {
  const isInWebApp = /^(apps\/web\/)?src\//.test(sourcePath);
  return isInWebApp && !NOT_COUNTED.test(sourcePath);
}

export function journeyCoverageOptions(outputDirectory: string): CoverageReportOptions {
  return {
    name: journeyCoverageReportName,
    outputDir: outputDirectory,
    entryFilter: { '**/node_modules/**': false, '**/assets/*.js': true },
    sourceFilter: isCountedWebSource,
    sourcePath: (sourcePath) => sourcePath.replace(/tsr-split=.*$/, ''),
    sourceMapResolver: (url) => {
      const file = path.join(builtAssetsDirectory, path.basename(new URL(url).pathname));
      if (existsSync(file)) {
        return Promise.resolve(JSON.parse(readFileSync(file, 'utf8')) as unknown);
      }
      recordCoverageFailure(outputDirectory, `source map missing on disk: ${path.basename(file)}`);
      return Promise.resolve(undefined);
    },
    reports: [['raw']],
  };
}

export async function withinTime<T>(outputDirectory: string, what: string, work: () => Promise<T>) {
  let timer: NodeJS.Timeout | undefined;
  const timeout = new Promise<never>((_, reject) => {
    timer = setTimeout(() => reject(new Error(`took over ${COVERAGE_CALL_MS / 1000} s`)), COVERAGE_CALL_MS);
  });
  try {
    return await Promise.race([work(), timeout]);
  } catch (error) {
    recordCoverageFailure(outputDirectory, `${what}: ${error instanceof Error ? error.message : String(error)}`);
    return undefined;
  } finally {
    clearTimeout(timer);
  }
}

const builtChunkName = (url: string) => /\/assets\/([^/]+\.js)$/.exec(url)?.[1];

type Recording = { page: Page; report: CoverageReport; outputDir: string; cdp: CDPSession; stopped: boolean };

const sourceCache = new Map<string, string>();

function builtChunkSource(name: string) {
  const cached = sourceCache.get(name);
  if (cached !== undefined) {
    return cached;
  }
  const source = readFileSync(path.join(builtAssetsDirectory, name), 'utf8');
  sourceCache.set(name, source);
  return source;
}

async function take(recording: Recording) {
  const { page, report, outputDir, cdp } = recording;
  if (recording.stopped || page.isClosed() || page.url() === 'about:blank') {
    return;
  }
  const taken = await withinTime(outputDir, 'take coverage', async () => {
    const { result } = await cdp.send('Profiler.takePreciseCoverage');
    const entries = result.flatMap(({ url, functions }) => {
      const name = builtChunkName(url);
      return name ? [{ url, source: builtChunkSource(name), functions }] : [];
    });
    if (entries.length > 0) {
      await report.add(entries);
    }
    return true;
  });
  recording.stopped = !taken;
}

export async function startJourneyCoverage(page: Page) {
  const outputDirectory = journeyCoverageDirectory();
  if (!outputDirectory || page.context().browser()?.browserType().name() !== 'chromium') {
    return;
  }
  const context = page.context();
  const cdp = await withinTime(outputDirectory, 'start coverage', async () => {
    const session = await context.newCDPSession(page);
    await session.send('Profiler.enable');
    await session.send('Profiler.startPreciseCoverage', { callCount: true, detailed: true });
    return session;
  });
  if (!cdp) {
    return;
  }
  const recording = {
    page,
    outputDir: outputDirectory,
    cdp,
    stopped: false,
    report: new CoverageReport(journeyCoverageOptions(outputDirectory)),
  };
  const { goto, reload, close } = {
    goto: page.goto.bind(page),
    reload: page.reload.bind(page),
    close: page.close.bind(page),
  };
  const closeContext = context.close.bind(context);
  page.goto = async (url, options) => {
    await take(recording);
    return goto(url, options);
  };
  page.reload = async (options) => {
    await take(recording);
    return reload(options);
  };
  page.close = async (options) => {
    await take(recording);
    return close(options);
  };
  context.close = async (options) => {
    await take(recording);
    return closeContext(options);
  };
}
