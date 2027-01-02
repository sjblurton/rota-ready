// Says which reviewers a PR needs, from the files it changes and its `merge with care` label.
// guard-pr-review.mjs imports it for `gh pr ready`, `pnpm pr:check` for a body not yet published,
// and `/go` and `ship-ticket` run it: node .claude/hooks/pr-reviewers.mjs <PR number>
// `rereads` picks the files that, committed after a review began, ask for that reviewer again.
// `report` starts the line that says a review finished. `code-review` has none, so the hook reads its own result.
import path from 'node:path';
import process from 'node:process';
import {
  careLabel,
  careReasons,
  mostFilesListed,
  readPullRequest,
  unwaivedReasons,
} from '../../.github/scripts/merge-with-care.mjs';

const testFile = /(?:^|\/)(?:__test__|e2e)\/|\.(?:test|spec)\.(?:[mc]?js|tsx?)$/;
// Under `e2e/`, but a program and not a test, so the standards review goes on it too.
const browserReviewProgram = /(?:^|\/)e2e\/browser-review\/(?!.*\.test\.)/;
// Markdown anywhere, anything but a script under `docs/`, and pictures under `.claude/`, whose settings aren't documentation.
const documentationFile = /\.md$|^docs\/(?!.*\.(?:[mc]?js|tsx?)$)|^\.claude\/.*\.(?:png|jpe?g|gif|webp|svg)$/;

// Documentation that agents act on, so it gets the bug review too.
const agentPageFile = /^\.claude\/|(?:^|\/)AGENTS\.md$|^docs\/agents\/|^CODING_STANDARDS\.md$/;
const mockUpFile = /^docs\/.*\.html$/;
// Read only by test runs. `vite.config.ts` builds the app as well, so it isn't one.
const testConfigFile = /^apps\/web\/playwright(?:\.[\w-]+)?\.config\.ts$|^packages\/shared\/vitest\.config\.ts$/;
const pictureFile = /\.(?:png|jpe?g|gif|webp|svg)$/i;
const webAppFile = /^apps\/web\//;
const sharedPackageFile = /^packages\/shared\//;
const lockFile = 'pnpm-lock.yaml';
const packageManifest = /(?:^|\/)package\.json$/;
const wordingOrStyleFile = /^apps\/web\/src\/i18n\/locales\/|^apps\/web\/.*\.css$/;
const componentFile = /^apps\/web\/src\/.*\.tsx$/;
// An added or removed line that names a handler, a route loader or a hook other than the two for wording and layout.
const behaviourLine =
  /^[+-].*(?:\bon[A-Z]\w*\s*[=:(]|\bhandle[A-Z]|\b(?:loader|beforeLoad)\b|\buse(?!Translation\b|PhoneLayout\b)[A-Z]\w*\s*[(<])/m;

const isDocumentation = (file) => documentationFile.test(file);
const isPicture = (file) => pictureFile.test(file);
const isCode = (file) => !isDocumentation(file) && !isPicture(file);
const isTest = (file) => isCode(file) && testFile.test(file);
const isAppCode = (file) => !testFile.test(file) && !isDocumentation(file);
const isPage = (file) => isDocumentation(file) && !isPicture(file) && !mockUpFile.test(file);
const isAgentPage = (file) => isPage(file) && agentPageFile.test(file);
// The docs review leaves mock-ups out, so the bug review reads them.
const isMockUp = (file) => mockUpFile.test(file);

function isBrowserFile(file, allFiles) {
  if (isPicture(file)) {
    return true;
  }
  if (isDocumentation(file) || isTest(file) || testConfigFile.test(file)) {
    return false;
  }
  if (webAppFile.test(file) || sharedPackageFile.test(file)) {
    return true;
  }
  // With a `package.json` in the PR, that file says whose package moved.
  return file === lockFile && allFiles.every((other) => !packageManifest.test(other));
}

const bugsAndSpec = {
  name: 'Bugs and spec',
  skill: 'code-review',
  goesOn: (file) => isCode(file) || isAgentPage(file) || isMockUp(file),
  rereads: isAppCode,
};

// It runs in the main session, so no result of its own says it finished: the skill prints the line after posting.
const browser = {
  name: 'Browser',
  skill: 'browser-review',
  report: 'Browser review',
  isReportedByCommand: true,
  goesOn: isBrowserFile,
  // One run a PR, so no later change asks for another. The hook still checks that the commit it saw is on the PR.
  rereads: () => false,
};

export const blastRadius = {
  name: 'Blast radius',
  skill: 'blast-radius-review',
  report: 'Blast radius review',
  rereads: isAppCode,
};

const reviewers = [
  bugsAndSpec,
  {
    name: 'Code standards',
    skill: 'standards-review',
    report: 'Standards review',
    goesOn: (file) => isCode(file) && (!isTest(file) || browserReviewProgram.test(file)),
  },
  { name: 'Tests', skill: 'tests-review', report: 'Tests review', goesOn: isTest, rereads: isTest },
  {
    name: 'Docs',
    skill: 'docs-review',
    report: 'Docs review',
    goesOn: isPage,
    rereads: isPage,
  },
  browser,
];

function isQuickLook({ path: file, patch, changes }) {
  if (isPicture(file) || wordingOrStyleFile.test(file)) {
    return true;
  }
  if (!componentFile.test(file)) {
    return false;
  }
  if (patch === undefined) {
    return changes === 0;
  }
  return !behaviourLine.test(patch);
}

function reviewersForFiles(changedFiles) {
  const paths = changedFiles.flatMap((file) => [file.path, file.previousPath].filter(Boolean));
  const isListIncomplete = changedFiles.length === 0 || changedFiles.length >= mostFilesListed;
  const browserFiles = changedFiles.filter((file) =>
    [file.path, file.previousPath].filter(Boolean).some((name) => isBrowserFile(name, paths)),
  );
  const look = !isListIncomplete && browserFiles.every(isQuickLook) ? 'quick look' : 'full test';
  return reviewers
    .filter(({ goesOn }) => isListIncomplete || paths.some((file) => goesOn(file, paths)))
    .map((reviewer) => ({ ...reviewer, ...(reviewer === browser && { look }) }));
}

export async function reviewersOfPullRequest({ pullRequest, directory, unpublishedBody }) {
  const details = await readPullRequest({ pullRequest, directory, unpublishedBody });
  const needed = reviewersForFiles(details.files);
  const reasons = await careReasons(details, directory);
  const isCareNeeded = details.labels.includes(careLabel) || unwaivedReasons(details, reasons).length > 0;
  if (isCareNeeded) {
    return [...needed, blastRadius];
  }
  return needed;
}

export function titleOf({ name, look }) {
  return look ? `${name}, ${look}` : name;
}

function lineFor(reviewer, pullRequest) {
  return `${titleOf(reviewer)}: run the \`${reviewer.skill}\` skill with ${pullRequest}`;
}

async function answer(pullRequest) {
  const needed = await reviewersOfPullRequest({ pullRequest, directory: process.cwd() });
  return needed.map((reviewer) => lineFor(reviewer, pullRequest));
}

if (path.resolve(process.argv[1] ?? '') === import.meta.filename) {
  const pullRequest = process.argv[2] ?? '';
  if (!/^\d+$/.test(pullRequest)) {
    process.stderr.write('Usage: node .claude/hooks/pr-reviewers.mjs <PR number>\n');
    process.exit(1);
  }
  const lines = await answer(pullRequest);
  process.stdout.write(lines.join('\n') + '\n');
}
