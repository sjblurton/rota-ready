import { CoverageReport } from 'monocart-coverage-reports';
import { journeyCoverageOptions } from './journey-coverage.ts';

type ReportRun = { outputDir: string; inputDirs: string[] };

async function writeReports({ outputDir, inputDirs }: ReportRun) {
  const options = journeyCoverageOptions(outputDir);
  const merging = inputDirs.length > 0;
  const report = new CoverageReport({
    ...options,
    ...(merging ? { inputDir: inputDirs, reports: [['json-summary'], ['v8']] } : {}),
  });
  await report.generate();
}

const [outputDir, ...inputDirs] = process.argv.slice(2);
await (
  outputDir ? writeReports({ outputDir, inputDirs }) : Promise.reject(new Error('no output directory given'))
).catch((error: unknown) => {
  console.warn(`Journey coverage report skipped: ${error instanceof Error ? error.message : String(error)}`);
});
