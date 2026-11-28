import { execFileSync, spawnSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import { relative, resolve } from 'node:path';
import process from 'node:process';
import { findRelatedTests } from './related-tests.ts';

const baseRef = process.argv[2] ?? 'origin/main';

function git(...args: string[]): string[] {
  return execFileSync('git', args, { encoding: 'utf8' }).split('\n').filter(Boolean);
}

function findMergeBase(): string {
  try {
    return execFileSync('git', ['merge-base', baseRef, 'HEAD'], { encoding: 'utf8' }).trim();
  } catch {
    console.error(`Can't find ${baseRef}. Run git fetch, or pass a branch or commit that exists.`);
    process.exit(1);
  }
}

const repoRoot = execFileSync('git', ['rev-parse', '--show-toplevel'], { encoding: 'utf8' }).trim();
const mergeBase = findMergeBase();
const changedFiles = [
  ...git('diff', '--name-only', mergeBase),
  ...git('ls-files', '--others', '--exclude-standard'),
]
  .map((file) => resolve(repoRoot, file))
  .filter((file) => existsSync(file));

if (changedFiles.length === 0) {
  console.log(`Nothing has changed since ${baseRef}, so there are no related tests to run.`);
  process.exit(0);
}

const workspacePackages: { path: string }[] = JSON.parse(
  execFileSync('pnpm', ['ls', '--recursive', '--depth', '-1', '--json'], { encoding: 'utf8' }),
);
const packageDirs = workspacePackages
  .map((workspacePackage) => workspacePackage.path)
  .filter((dir) => dir !== repoRoot);
const sourceFiles = git('ls-files', '--cached', '--others', '--exclude-standard')
  .map((file) => resolve(repoRoot, file))
  .filter((file) => existsSync(file));

const runs = findRelatedTests({ repoRoot, packageDirs, sourceFiles, changedFiles });

if (runs.length === 0) {
  console.log(`No tests depend on the ${changedFiles.length} files changed since ${baseRef}.`);
  process.exit(0);
}

let failed = false;
for (const { packageDir, testFiles } of runs) {
  const name = relative(repoRoot, packageDir);
  const label =
    testFiles === 'all'
      ? 'every test file'
      : [`${testFiles.length} related test files:`, ...testFiles].join('\n  ');
  console.log(`\n${name}: running ${label}`);
  const result = spawnSync(
    'pnpm',
    ['exec', 'vitest', 'run', '--passWithNoTests', ...(testFiles === 'all' ? [] : testFiles)],
    {
      cwd: packageDir,
      stdio: 'inherit',
    },
  );
  if (result.status !== 0) failed = true;
}
process.exit(failed ? 1 : 0);
