import { readFileSync } from 'node:fs';
import { CoverageReport } from 'monocart-coverage-reports';
import { transformWithOxc } from 'vite';
import { isCountedWebSource, journeyCoverageOptions } from './journey-coverage.ts';

type ReportRun = { outputDir: string; inputDirs: string[] };
type UnloadedFile = { source: string; sourcePath: string; sourceMap?: unknown };

const RUNTIME_EXPORT =
  /^export\s+(?:async\s+)?(?:const|let|var|function|class|enum|default)\b|^export\s+\*|^export\s+\{(?!\s*type\b)/m;

function isCountedFile(filePath: string) {
  const path = filePath.replaceAll('\\', '/');
  return (
    /\.tsx?$/.test(path) &&
    isCountedWebSource(path.slice(path.indexOf('/src/') + 1)) &&
    RUNTIME_EXPORT.test(readFileSync(filePath, 'utf8'))
  );
}

async function compileForCounting(file: UnloadedFile) {
  const { code, map } = await transformWithOxc(file.source, file.sourcePath, { sourcemap: true });
  file.source = code;
  file.sourceMap = map;
}

async function writeReports({ outputDir, inputDirs }: ReportRun) {
  const options = journeyCoverageOptions(outputDir);
  const merging = inputDirs.length > 0;
  const report = new CoverageReport({
    ...options,
    ...(merging
      ? {
          inputDir: inputDirs,
          reports: [['json-summary'], ['v8']],
          all: { dir: ['src'], filter: isCountedFile, transformer: compileForCounting },
        }
      : {}),
  });
  await report.generate();
}

const [outputDir, ...inputDirs] = process.argv.slice(2);
await (
  outputDir ? writeReports({ outputDir, inputDirs }) : Promise.reject(new Error('no output directory given'))
).catch((error: unknown) => {
  console.warn(`Journey coverage report skipped: ${error instanceof Error ? error.message : String(error)}`);
});
