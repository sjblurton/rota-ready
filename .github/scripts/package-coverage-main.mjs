import { existsSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { isSafeFileName, packages } from './ci-report-vitest-coverage.mjs';
import { isSafeCommit } from './journey-coverage-main.mjs';

export const mainPackageCoverageDirectory = 'main-package-coverage';
export const mainPackageSummaryFile = 'package-coverage-main.json';

function readSummary(file) {
  try {
    return JSON.parse(readFileSync(file, 'utf8'));
  } catch {
    return;
  }
}

export function readMainPackageCoverage(repositoryRoot) {
  const file = path.resolve(repositoryRoot, mainPackageCoverageDirectory, mainPackageSummaryFile);
  if (!existsSync(file)) {
    return;
  }
  const { commit, packages: saved = {} } = readSummary(file) ?? {};
  if (!isSafeCommit(commit)) {
    return;
  }
  const files = new Map(
    packages.map(({ dir }) => [
      dir,
      new Map(Object.entries(saved[dir] ?? {}).filter(([name]) => name.startsWith(`${dir}/`) && isSafeFileName(name))),
    ]),
  );
  if (files.values().every((measured) => measured.size === 0)) {
    return;
  }
  return { commit, files };
}
