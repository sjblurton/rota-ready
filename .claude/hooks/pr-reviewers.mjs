// Says which reviewers a PR needs, from the files it changes. guard-pr-review.mjs imports it for `gh pr ready`,
// and `/go` and `ship-ticket` run it: node .claude/hooks/pr-reviewers.mjs <PR number>
// `rereads` picks the files that, committed after a review began, ask for that reviewer again.
// While none of a PR's reviewers is built, `code-review` stands in, so that no PR goes unreviewed.
// A reviewer with no `skill` isn't built yet. To build one, add its `skill` and the `report` its last line starts with.
import { spawnSync } from 'node:child_process';
import path from 'node:path';
import process from 'node:process';

const testFile = /(?:^|\/)(?:__test__|e2e)\/|\.(?:test|spec)\.(?:[mc]?js|tsx?)$/;
// Markdown anywhere, anything but a script under `docs/`, and pictures under `.claude/`, whose settings aren't documentation.
const documentationFile = /\.md$|^docs\/(?!.*\.(?:[mc]?js|tsx?)$)|^\.claude\/.*\.(?:png|jpe?g|gif|webp|svg)$/;

// Documentation that agents act on, so it gets the bug review too.
const agentPageFile = /^\.claude\/|(?:^|\/)AGENTS\.md$|^docs\/agents\/|^CODING_STANDARDS\.md$/;
const mockUpFile = /^docs\/.*\.html$/;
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
// GitHub lists no more files of a PR than this.
const mostFilesListed = 3000;
const pullRequests = 'repos/{owner}/{repo}/pulls/';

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
  if (isDocumentation(file) || isTest(file)) {
    return false;
  }
  if (isPicture(file) || webAppFile.test(file) || sharedPackageFile.test(file)) {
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

const browser = { name: 'Browser', goesOn: isBrowserFile };

const reviewers = [
  bugsAndSpec,
  {
    name: 'Code standards',
    skill: 'standards-review',
    report: 'Standards review',
    goesOn: (file) => isCode(file) && !isTest(file),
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

function reviewersFor(changedFiles) {
  const paths = changedFiles.flatMap((file) => [file.path, file.previousPath].filter(Boolean));
  const isListIncomplete = changedFiles.length === 0 || changedFiles.length >= mostFilesListed;
  const browserFiles = changedFiles.filter((file) =>
    [file.path, file.previousPath].filter(Boolean).some((name) => isBrowserFile(name, paths)),
  );
  const look = !isListIncomplete && browserFiles.every(isQuickLook) ? 'quick look' : 'full test';
  const needed = reviewers
    .filter(({ goesOn }) => isListIncomplete || paths.some((file) => goesOn(file, paths)))
    .map((reviewer) => ({ ...reviewer, ...(reviewer === browser && { look }) }));
  if (needed.some(({ skill }) => skill)) {
    return needed;
  }
  return [{ ...bugsAndSpec, isStandingIn: true }, ...needed];
}

export function reviewersOfPullRequest({ pullRequest, directory }) {
  const programArguments = ['api', '--paginate', '--slurp', `${pullRequests}${pullRequest}/files`];
  const { status, stdout, stderr, error } = spawnSync('gh', programArguments, {
    cwd: directory,
    encoding: 'utf8',
    timeout: 30_000,
    maxBuffer: 100 * 1024 * 1024,
  });
  if (status !== 0) {
    throw new Error(`\`gh ${programArguments.join(' ')}\` failed: ${(error?.message ?? stderr).trim()}`);
  }
  const files = JSON.parse(stdout)
    .flat()
    .map(({ filename, previous_filename: previousPath, patch, changes }) => ({
      path: filename,
      previousPath,
      patch,
      changes,
    }));
  return reviewersFor(files);
}

function lineFor({ name, skill, look, isStandingIn }, pullRequest) {
  const note = isStandingIn ? 'standing in while the others are not built' : look;
  const title = note ? `${name}, ${note}` : name;
  if (!skill) {
    return `${title}: not built yet, so there is nothing to run`;
  }
  return `${title}: run the \`${skill}\` skill with ${pullRequest}`;
}

function answer(pullRequest) {
  const needed = reviewersOfPullRequest({ pullRequest, directory: process.cwd() });
  return needed.map((reviewer) => lineFor(reviewer, pullRequest));
}

if (path.resolve(process.argv[1] ?? '') === import.meta.filename) {
  const pullRequest = process.argv[2] ?? '';
  if (!/^\d+$/.test(pullRequest)) {
    process.stderr.write('Usage: node .claude/hooks/pr-reviewers.mjs <PR number>\n');
    process.exit(1);
  }
  process.stdout.write(answer(pullRequest).join('\n') + '\n');
}
