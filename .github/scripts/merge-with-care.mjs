// Says why a PR needs care before it is merged, from the files it changes, and labels it `merge with care`.
// .github/workflows/merge-with-care.yml runs it on each push to a PR, and .claude/hooks/pr-reviewers.mjs imports it.
// To see the reasons: node .github/scripts/merge-with-care.mjs <PR number>. Add --label to put the label on.
// On the repo owner's PR, a "- Leave: no `merge with care` label for <reason>, because <why>." line under
// "Left undone or unchecked" keeps that one reason from labelling it.
// It only reads what GitHub says about the PR, and never runs the PR's code.
// A PR's file names and lock file are written by whoever opened it, so it prints them quoted.
import { execFile } from 'node:child_process';
import path from 'node:path';
import process from 'node:process';
import { promisify } from 'node:util';

const run = promisify(execFile);

export const careLabel = 'merge with care';

const repository = 'repos/{owner}/{repo}/';
const lockFile = 'pnpm-lock.yaml';
const wordingFile = 'apps/web/src/i18n/locales/en.json';
// GitHub lists no more files of a PR than this.
export const mostFilesListed = 3000;

const notRunLiveFile =
  /(?:^|\/)(?:__test__|e2e|dev-seed|dev-tools|generated)\/|\.(?:test|spec)\.(?:[mc]?js|tsx?)$|\.md$/;
const contractFile = /^apps\/api\/src\/.*-contract\.ts$/;
const accessLine = /^[+-].*\baccess:/m;
const packageFile = /^(?:apps\/(?:api|web)\/)?package\.json$/;
// The scripts Render and the deploy run.
const deployScriptLine = /^[+-]\s*"(?:build|start|db:migrate)"\s*:/m;
const otherWorkflowFile = /^\.github\/workflows\/(?!ci\.yml$)[^/]+\.ya?ml$/;
// Any use of `secrets` but GitHub's own token: `secrets.X`, `secrets[...]`, `secrets:` and `toJSON(secrets)`.
const secretUse = /\bsecrets\b[ \t]*(?:\.(?!GITHUB_TOKEN\b)|\[|:|\))/;
// A permission that can push code, start a workflow or sign in to a cloud.
const widePermission = /\b(?:contents|actions|id-token):[ \t]*['"]?write\b|\bwrite-all\b/;
// An `environment:` key, on its own line or a patch's.
const environmentKey = /^[+-]?[ \t]*environment:/m;
// It pushes pictures to PR branches only, so it counts when a changed line says what it may do or where it pushes.
const picturesWorkflow = '.github/workflows/accept-screens.yml';
const pictureReachLine =
  /^[+-](?:[ \t-]*(?:permissions|environment|ref|\w*TOKEN|REPOSITORY|BRANCH)[ \t]*:|.*(?:\bsecrets\b|:[ \t]*(?:read|write|none)\b|\bwrite-all\b|\bgit push\b|push-screens))/m;

const kinds = {
  database: {
    name: "the database's structure or its saved data",
    files: [/^apps\/api\/prisma\/(?:migrations\/|schema\.prisma$)/, /^apps\/api\/src\/lib\/db\.ts$/],
  },
  access: {
    name: 'sign-in, or who can see what',
    files: [
      /^apps\/api\/src\/(?:app\.ts$|lib\/auth\.ts$|contracts\/(?:checks\/|endpoint\.ts$))/,
      /^apps\/api\/src\/modules\/(?:department-access|managers|operators|staff-link-reports|staff-links|users)\//,
      /^apps\/api\/src\/modules\/venues\/(?:require-|venue-data\.ts$|venue-service\.ts$)/,
      /^apps\/api\/src\/modules\/departments\/require-department\.ts$/,
      /^apps\/api\/src\/modules\/staff-members\/staff-member-(?:data|service)\.ts$/,
      /^apps\/api\/src\/routes\/(?:users|managers|operator|staff-apps|staff-links)\//,
      /^apps\/api\/src\/routes\/staff-members\/(?:add-staff-member\/add-staff-member-service\.ts$|get-days-worked\/|get-department-days-worked\/|get-staff-link\/|regenerate-staff-link\/)/,
      /^apps\/api\/src\/routes\/venues\/(?:create-venue|list-venues)\//,
      /^apps\/api\/src\/routes\/rota\/(?:get-comparison|get-published-rota|get-rota-statuses)\//,
      /^apps\/api\/src\/routes\/departments\/list-departments\//,
      /^apps\/web\/src\/(?:lib\/(?:supabase|api)\/|routes\/_authenticated\.tsx$|features\/managers\/queries\/)/,
      /^apps\/web\/src\/features\/users\/(?:utils|queries|hooks)\//,
      /^apps\/web\/src\/features\/users\/components\/(?:auth-form|signup|login|forgot-password|reset-password|confirm-email)/,
    ],
  },
  messages: {
    name: 'emails or texts to real people',
    files: [
      /^apps\/api\/src\/(?:lib\/email-sender\.ts|i18n\/en\.ts)$/,
      /^apps\/api\/src\/modules\/(?:notify-staff|shift-notifications)\//,
      /^apps\/api\/src\/routes\/rota\/(?:publish|send-updates)\//,
      /^apps\/web\/src\/features\/staff-links\/(?:utils\/whats-app|hooks\/copy-staff-link|queries\/staff-link-queries)\//,
      /^apps\/web\/src\/features\/staff-links\/components\/staff-link-dialog\/whats-app-button\/use-whats-app-staff-link\//,
      /^apps\/web\/src\/features\/rota\/components\/rota-page\/notify-result-list\/message-group-button\//,
      /^apps\/web\/src\/features\/rota\/components\/rota-page\/notify-result-list\/notify-group\/notify-person\/share-staff-link\/share-staff-link\.tsx$/,
      /^apps\/web\/src\/features\/users\/utils\/(?:confirmation-email|reset-password-link)\//,
    ],
  },
  deploy: {
    name: 'deploys and production settings',
    files: [
      /^(?:mise\.toml|\.github\/workflows\/ci\.yml)$/,
      /^\.github\/scripts\/(?:ci-gate|deploy-gate|render-deploy|last-deployed-sha|docs-only|push-screens)\.sh$/,
      /^apps\/web\/src\/lib\/api-base-url\//,
      /^apps\/(?:api\/(?:prisma|tsdown)|web\/vite)\.config\.ts$/,
      /^apps\/api\/src\/(?:start-)?server\.ts$/,
    ],
  },
};
const packagesKind = 'packages the live app runs on';
const waivableKinds = [...Object.values(kinds).map(({ name }) => name), packagesKind];

// Development dependencies whose output is part of what gets deployed.
const buildPackages = new Set([
  '@babel/core',
  '@rolldown/plugin-babel',
  '@tailwindcss/vite',
  '@tanstack/router-plugin',
  '@vitejs/plugin-react',
  'babel-plugin-react-compiler',
  'prisma',
  'tailwindcss',
  'tsdown',
  'vite',
]);

function namesOf({ path: file, previousPath }) {
  return [file, previousPath].filter(Boolean);
}

function changesLine({ patch, changes }, line) {
  if (patch === undefined) {
    return changes > 0;
  }
  return line.test(patch);
}

const changesAccess = (file) => contractFile.test(file.path) && changesLine(file, accessLine);
const changesDeployScript = (file) => packageFile.test(file.path) && changesLine(file, deployScriptLine);
const linesThatCount = { access: changesAccess, deploy: changesDeployScript };

function reasonsInFiles(files) {
  return Object.entries(kinds).flatMap(([key, { name, files: patterns }]) => {
    const found = files.filter(
      (file) =>
        namesOf(file).some((each) => !notRunLiveFile.test(each) && patterns.some((pattern) => pattern.test(each))) ||
        linesThatCount[key]?.(file),
    );
    if (found.length === 0) {
      return [];
    }
    return [{ kind: name, because: found.map((file) => file.path) }];
  });
}

function unquoted(text) {
  return text.replaceAll(/^'|'$/g, '');
}

function addToLock({ importers, snapshots }, keys, value) {
  const [section, entry, group, name, field] = keys;
  if (section === 'importers' && field === 'version') {
    importers.set(entry, [...(importers.get(entry) ?? []), { name, group, version: value }]);
  }
  if (section === 'snapshots' && keys.length === 2) {
    snapshots.set(entry, []);
  }
  if (section === 'snapshots' && keys.length === 4 && /^(?:optionalD|d)ependencies$/.test(group)) {
    snapshots.get(entry).push({ name, version: value });
  }
}

// Reads the parts of pnpm's lock file that say who depends on what. The last YAML document is the project's own.
function readLockFile(text) {
  const lock = { importers: new Map(), snapshots: new Map() };
  const keys = [];
  const projectDocument = text.split(/^---$/m).at(-1);
  const lines = projectDocument.split('\n');
  for (const line of lines) {
    const [, spaces, key, value = ''] = /^( *)('[^']*'|[^ ][^:]*(?::[^ :][^:]*)*):(?: (.*))?$/.exec(line) ?? [];
    if (key === undefined) {
      continue;
    }
    const depth = spaces.length / 2;
    keys.length = depth;
    keys[depth] = unquoted(key);
    addToLock(lock, keys, unquoted(value));
  }
  return lock;
}

const withoutPeers = (key) => key.replace(/\(.*$/, '');

function liveAndBuildPackagesIn(text) {
  const { importers, snapshots } = readLockFile(text);
  const live = new Set();
  const seen = new Set();
  const keyOf = ({ name, version }) => (snapshots.has(`${name}@${version}`) ? `${name}@${version}` : version);
  const follow = (key) => {
    // Types are never run, and build tools list them as dependencies.
    if (seen.has(key) || key.startsWith('@types/')) {
      return;
    }
    seen.add(key);
    live.add(withoutPeers(key));
    const dependencies = snapshots.get(key) ?? [];
    for (const next of dependencies) {
      follow(keyOf(next));
    }
  };
  const followImporter = (importer) => {
    if (seen.has(importer)) {
      return;
    }
    seen.add(importer);
    const declared = importers.get(importer) ?? [];
    for (const dependency of declared) {
      const { name, version, group } = dependency;
      if (group === 'devDependencies' && !buildPackages.has(name)) {
        continue;
      }
      if (version.startsWith('link:')) {
        followImporter(path.posix.join(importer, version.slice('link:'.length)));
        continue;
      }
      follow(keyOf(dependency));
    }
  };
  const apps = [...importers.keys()].filter((importer) => importer.startsWith('apps/'));
  for (const app of apps) {
    followImporter(app);
  }
  if (live.size === 0) {
    throw new Error(`Found no packages in ${lockFile}, so its format may have changed.`);
  }
  return live;
}

const onlyIn = (one, other) => [...one].filter((each) => !other.has(each));

function changedPackages(before, after) {
  return [...new Set([...onlyIn(after, before), ...onlyIn(before, after)])].toSorted();
}

async function api(directory, ...programArguments) {
  const { stdout } = await run('gh', ['api', ...programArguments], {
    cwd: directory,
    encoding: 'utf8',
    timeout: 30_000,
    maxBuffer: 100 * 1024 * 1024,
  }).catch((error) => {
    throw new Error(`\`gh api ${programArguments.join(' ')}\` failed: ${(error.stderr || error.message).trim()}`);
  });
  return stdout;
}

export async function readPullRequest({ pullRequest, directory }) {
  const [details, listed] = await Promise.all([
    api(directory, `${repository}pulls/${pullRequest}`),
    api(directory, '--paginate', '--slurp', `${repository}pulls/${pullRequest}/files`),
  ]);
  const { base, head, user, body = '', labels = [] } = JSON.parse(details);
  const files = JSON.parse(listed)
    .flat()
    .map(({ filename, previous_filename: previousPath, status, patch, changes }) => ({
      path: filename,
      previousPath,
      status,
      patch,
      changes,
    }));
  const isOwners = user !== undefined && user.login === base?.repo?.owner.login;
  const waivedKinds = isOwners ? waivedIn(String(body)) : [];
  return {
    files,
    labels: labels.map(({ name }) => name),
    waivedKinds,
    baseSha: base?.sha,
    headSha: head?.sha,
  };
}

// A reason counts as waived only when its line says why, and the why isn't a `<placeholder>`.
function waivedIn(body) {
  const sections = body.split(/^(?=## )/m);
  const lines = sections
    .filter((section) => /^## Left undone or unchecked\b/i.test(section))
    .join('')
    .split('\n');
  return waivableKinds.filter((kind) => {
    const start = `- Leave: no \`${careLabel}\` label for ${kind}, because `;
    return lines.some((line) => line.startsWith(start) && /^(?!<)\S/.test(line.slice(start.length)));
  });
}

export function unwaivedReasons({ waivedKinds }, reasons) {
  return reasons.filter(({ kind }) => !waivedKinds.includes(kind));
}

function contentAt({ directory, file, commit }) {
  const accept = 'Accept: application/vnd.github.raw+json';
  return api(directory, '-H', accept, `${repository}contents/${file}?ref=${commit}`);
}

async function beforeAndAfter({ baseSha, headSha, directory, file }) {
  const compared = await api(directory, `${repository}compare/${baseSha}...${headSha}`);
  const commits = [JSON.parse(compared).merge_base_commit.sha, headSha];
  return Promise.all(commits.map((commit) => contentAt({ directory, file, commit })));
}

const changesFile = ({ files }, name) => files.some((file) => file.path === name);

async function reasonsInPackages(details, directory) {
  if (!changesFile(details, lockFile)) {
    return [];
  }
  const [before, after] = await beforeAndAfter({ ...details, directory, file: lockFile });
  const moved = changedPackages(liveAndBuildPackagesIn(before), liveAndBuildPackagesIn(after));
  if (moved.length === 0) {
    return [];
  }
  return [{ kind: packagesKind, because: moved }];
}

function whatsAppWording(text) {
  const { rota, staffLink } = JSON.parse(text);
  return JSON.stringify([rota?.notify?.whatsApp, staffLink?.whatsAppMessage]);
}

async function reasonsInWording(details, directory) {
  if (!changesFile(details, wordingFile)) {
    return [];
  }
  const [before, after] = await beforeAndAfter({ ...details, directory, file: wordingFile });
  if (whatsAppWording(before) === whatsAppWording(after)) {
    return [];
  }
  return [{ kind: kinds.messages.name, because: [wordingFile] }];
}

const canReachProduction = (text) => [secretUse, widePermission, environmentKey].some((each) => each.test(text));

async function canChangeProduction(file, { baseSha, headSha }, directory) {
  if (namesOf(file).every((name) => name === picturesWorkflow)) {
    return changesLine(file, pictureReachLine);
  }
  if (canReachProduction(file.patch ?? '')) {
    return true;
  }
  const commit = file.status === 'removed' ? baseSha : headSha;
  return canReachProduction(await contentAt({ directory, file: file.path, commit }));
}

async function reasonsInWorkflows(details, directory) {
  const workflows = details.files.filter((file) => namesOf(file).some((name) => otherWorkflowFile.test(name)));
  const counts = await Promise.all(workflows.map((file) => canChangeProduction(file, details, directory)));
  const found = workflows.filter((_file, index) => counts[index]);
  if (found.length === 0) {
    return [];
  }
  return [{ kind: kinds.deploy.name, because: found.map((file) => file.path) }];
}

function joinedByKind(reasons) {
  const byKind = Map.groupBy(reasons, ({ kind }) => kind);
  return [...byKind].map(([kind, same]) => ({ kind, because: same.flatMap(({ because }) => because) }));
}

export async function careReasons(details, directory) {
  if (details.files.length >= mostFilesListed) {
    return [{ kind: 'too many files for GitHub to list, so any of them', because: [] }];
  }
  const readFromContents = await Promise.all(
    [reasonsInPackages, reasonsInWording, reasonsInWorkflows].map((reasonsIn) => reasonsIn(details, directory)),
  );
  return joinedByKind([...reasonsInFiles(details.files), ...readFromContents.flat()]);
}

function lineFor({ kind, because }) {
  return `${kind}: ${because.map((each) => JSON.stringify(each)).join(', ')}`;
}

async function main(pullRequest, shouldLabel) {
  const directory = process.cwd();
  const details = await readPullRequest({ pullRequest, directory });
  const reasons = await careReasons(details, directory);
  if (reasons.length === 0) {
    process.stdout.write('No reason found to merge with care.\n');
    return;
  }
  process.stdout.write(reasons.map(lineFor).join('\n') + '\n');
  if (!shouldLabel || details.labels.includes(careLabel) || unwaivedReasons(details, reasons).length === 0) {
    return;
  }
  await api(directory, '--method', 'POST', `${repository}issues/${pullRequest}/labels`, '-f', `labels[]=${careLabel}`);
  process.stdout.write(`Added the \`${careLabel}\` label.\n`);
}

if (path.resolve(process.argv[1] ?? '') === import.meta.filename) {
  const [pullRequest = '', flag] = process.argv.slice(2);
  if (!/^\d+$/.test(pullRequest) || (flag && flag !== '--label')) {
    throw new Error('Usage: node .github/scripts/merge-with-care.mjs <PR number> [--label]');
  }
  await main(pullRequest, flag === '--label');
}
