import { existsSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { CoverageReport } from 'monocart-coverage-reports';
import {
  builtAssetsDirectory,
  journeyCoverageOptions,
  readCoverageFailures,
  recordCoverageFailure,
} from './journey-coverage.ts';

const INCOMPLETE_FILE = 'incomplete.txt';

function readIncompleteNotes(directory: string) {
  const file = path.join(directory, INCOMPLETE_FILE);
  return existsSync(file) ? readFileSync(file, 'utf8').split('\n').filter(Boolean) : [];
}

function writeIncompleteNotes(directory: string, notes: string[]) {
  if (notes.length > 0) {
    writeFileSync(path.join(directory, INCOMPLETE_FILE), `${notes.join('\n')}\n`);
  }
}

function builtChunksWithNothingRun() {
  if (!existsSync(builtAssetsDirectory)) {
    return [];
  }
  return readdirSync(builtAssetsDirectory)
    .filter((name) => name.endsWith('.js'))
    .map((name) => {
      const source = readFileSync(path.join(builtAssetsDirectory, name), 'utf8');
      const ranges = [{ startOffset: 0, endOffset: source.length, count: 0 }];
      return { url: `http://localhost/assets/${name}`, source, functions: [{ functionName: '', ranges }] };
    });
}

async function writeShardReport(outputDirectory: string) {
  const report = new CoverageReport(journeyCoverageOptions(outputDirectory));
  const chunks = builtChunksWithNothingRun();
  if (chunks.length === 0) {
    recordCoverageFailure(outputDirectory, 'the built chunks are missing on disk');
  }
  await report.add(chunks);
  await report.generate();
  writeIncompleteNotes(path.join(outputDirectory, 'raw'), readCoverageFailures(outputDirectory));
}

async function writeMergedReport(outputDirectory: string, inputDirectories: string[]) {
  const report = new CoverageReport({
    ...journeyCoverageOptions(outputDirectory),
    inputDir: inputDirectories,
    reports: [['json-summary'], ['json'], ['v8']],
  });
  await report.generate();
  writeIncompleteNotes(
    outputDirectory,
    inputDirectories.flatMap((directory) => readIncompleteNotes(directory)),
  );
}

const [outputDirectory, ...inputDirectories] = process.argv.slice(2);
async function writeReport(directory: string | undefined) {
  if (!directory) {
    throw new Error('no output directory given');
  }
  if (inputDirectories.length > 0) {
    await writeMergedReport(directory, inputDirectories);
  } else {
    await writeShardReport(directory);
  }
}

try {
  await writeReport(outputDirectory);
} catch (error: unknown) {
  if (outputDirectory) {
    rmSync(path.join(outputDirectory, 'coverage-summary.json'), { force: true });
  }
  process.stderr.write(`Journey coverage report skipped: ${error instanceof Error ? error.message : String(error)}\n`);
}
