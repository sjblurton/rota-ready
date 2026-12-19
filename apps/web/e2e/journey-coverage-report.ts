import { existsSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { CoverageReport } from 'monocart-coverage-reports';
import {
  builtAssetsDirectory,
  journeyCoverageOptions,
  readCoverageFailures,
  recordCoverageFailure,
} from './journey-coverage.ts';

const INCOMPLETE_FILE = 'incomplete.txt';

function readIncompleteNotes(directory: string) {
  const file = join(directory, INCOMPLETE_FILE);
  return existsSync(file) ? readFileSync(file, 'utf8').split('\n').filter(Boolean) : [];
}

function writeIncompleteNotes(directory: string, notes: string[]) {
  if (notes.length > 0) writeFileSync(join(directory, INCOMPLETE_FILE), `${notes.join('\n')}\n`);
}

function builtChunksWithNothingRun() {
  if (!existsSync(builtAssetsDirectory)) return [];
  return readdirSync(builtAssetsDirectory)
    .filter((name) => name.endsWith('.js'))
    .map((name) => {
      const source = readFileSync(join(builtAssetsDirectory, name), 'utf8');
      const ranges = [{ startOffset: 0, endOffset: source.length, count: 0 }];
      return { url: `http://localhost/assets/${name}`, source, functions: [{ functionName: '', ranges }] };
    });
}

async function writeShardReport(outputDir: string) {
  const report = new CoverageReport(journeyCoverageOptions(outputDir));
  const chunks = builtChunksWithNothingRun();
  if (chunks.length === 0) recordCoverageFailure(outputDir, 'the built chunks are missing on disk');
  await report.add(chunks);
  await report.generate();
  writeIncompleteNotes(join(outputDir, 'raw'), readCoverageFailures(outputDir));
}

async function writeMergedReport(outputDir: string, inputDirs: string[]) {
  const report = new CoverageReport({
    ...journeyCoverageOptions(outputDir),
    inputDir: inputDirs,
    reports: [['json-summary'], ['v8']],
  });
  await report.generate();
  writeIncompleteNotes(
    outputDir,
    inputDirs.flatMap((directory) => readIncompleteNotes(directory)),
  );
}

const [outputDir, ...inputDirs] = process.argv.slice(2);
await (
  outputDir
    ? inputDirs.length > 0
      ? writeMergedReport(outputDir, inputDirs)
      : writeShardReport(outputDir)
    : Promise.reject(new Error('no output directory given'))
).catch((error: unknown) => {
  if (outputDir) rmSync(join(outputDir, 'coverage-summary.json'), { force: true });
  console.warn(`Journey coverage report skipped: ${error instanceof Error ? error.message : String(error)}`);
});
