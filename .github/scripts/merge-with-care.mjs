// Says why a PR needs care before it is merged, from the files it changes, and labels it `merge with care`.
// .github/workflows/merge-with-care.yml runs it on each push to a PR, and .claude/hooks/pr-reviewers.mjs imports it.
// To see the reasons: node .github/scripts/merge-with-care.mjs <PR number>. Add --label to put the label on.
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
// GitHub lists no more files of a PR than this.
export const mostFilesListed = 3000;

// Neither the live site nor the live API runs these.
const notLiveFile = /(?:^|\/)(?:__test__|e2e|dev-seed|dev-tools|generated)\/|\.(?:test|spec)\.(?:[mc]?js|tsx?)$|\.md$/;
const contractFile = /^apps\/api\/src\/.*-contract\.ts$/;
const accessLine = /^[+-].*\baccess:/m;

const kinds = {
  database: {
    name: "the database's structure or its saved data",
    files: [/^apps\/api\/prisma\/(?:migrations\/|schema\.prisma$)/, /^apps\/api\/src\/lib\/db\.ts$/],
  },
  access: {
    name: 'sign-in, or who can see what',
    files: [
      /^apps\/api\/src\/(?:app\.ts$|lib\/auth\.ts$|contracts\/(?:checks\/|endpoint\.ts$))/,
      /^apps\/api\/src\/modules\/(?:department-access|users|operators|staff-links)\//,
      /^apps\/api\/src\/modules\/venues\/require-/,
      /^apps\/api\/src\/routes\/(?:users|managers|operator|staff-apps|staff-links)\//,
      /^apps\/web\/src\/(?:lib\/(?:supabase|api)\/|routes\/_authenticated\.tsx$|features\/managers\/queries\/)/,
      /^apps\/web\/src\/features\/users\/(?:utils|queries|hooks)\//,
      /^apps\/web\/src\/features\/users\/components\/(?:auth-form|signup|login|forgot-password|reset-password|confirm-email)/,
    ],
  },
  messages: {
    name: 'emails or texts to real people',
    files: [
      /^apps\/api\/src\/(?:lib\/email-sender\.ts|i18n\/en\.ts)$/,
      /^apps\/api\/src\/modules\/(?:notify-staff|shift-notifications|error-records\/new-error-alert)\//,
      /^apps\/api\/src\/routes\/rota\/(?:publish|send-updates)\//,
      /^apps\/web\/src\/features\/staff-links\/utils\/whats-app\//,
      /^apps\/web\/src\/features\/users\/utils\/(?:confirmation-email|reset-password-link)\//,
      /^supabase\/templates\//,
    ],
  },
  deploy: {
    name: 'deploys and production settings',
    files: [
      /^(?:render\.yaml|mise\.toml|\.github\/workflows\/ci\.yml)$/,
      /^\.github\/scripts\/(?:deploy-gate|render-deploy|last-deployed-sha|docs-only)\.sh$/,
      /^apps\/(?:api\/(?:prisma|tsdown)|web\/vite)\.config\.ts$/,
      /^apps\/api\/src\/(?:start-)?server\.ts$/,
    ],
  },
};
const packagesKind = 'packages the live app runs on';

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

function changesAccess({ path: file, patch, changes }) {
  if (!contractFile.test(file)) {
    return false;
  }
  if (patch === undefined) {
    return changes > 0;
  }
  return accessLine.test(patch);
}

function reasonsInFiles(files) {
  return Object.entries(kinds).flatMap(([key, { name, files: patterns }]) => {
    const found = files.filter(
      (file) =>
        namesOf(file).some((each) => !notLiveFile.test(each) && patterns.some((pattern) => pattern.test(each))) ||
        (key === 'access' && changesAccess(file)),
    );
    return found.length > 0 ? [{ kind: name, because: found.map((file) => file.path) }] : [];
  });
}

function unquoted(text) {
  return text.replaceAll(/^'|'$/g, '');
}

// Reads the parts of pnpm's lock file that say who depends on what. The last YAML document is the project's own.
function readLockFile(text) {
  const importers = new Map();
  const snapshots = new Map();
  let section;
  let entry;
  let group;
  let dependency;
  const projectDocument = text.split(/^---$/m).at(-1);
  const lines = projectDocument.split('\n');
  for (const line of lines) {
    const indent = line.search(/\S/);
    const [, key, value = ''] = /^ *('[^']*'|[^ ][^:]*(?::[^ :][^:]*)*):(?: (.*))?$/.exec(line) ?? [];
    if (key === undefined) {
      continue;
    }
    if (indent === 0) {
      section = key;
    } else if (indent === 2) {
      entry = unquoted(key);
      if (section === 'importers') {
        importers.set(entry, []);
      }
      if (section === 'snapshots') {
        snapshots.set(entry, []);
      }
    } else if (indent === 4) {
      group = key;
    } else if (indent === 6 && section === 'importers') {
      dependency = { name: unquoted(key), group };
      importers.get(entry).push(dependency);
    } else if (indent === 6 && section === 'snapshots' && /^(?:optionalD|d)ependencies$/.test(group)) {
      snapshots.get(entry).push({ name: unquoted(key), version: unquoted(value) });
    } else if (indent === 8 && section === 'importers' && key === 'version') {
      dependency.version = unquoted(value);
    }
  }
  return { importers, snapshots };
}

const withoutPeers = (key) => key.replace(/\(.*$/, '');

// Every `name@version` the live app installs, plus the packages that build it.
export function livePackages(text) {
  const { importers, snapshots } = readLockFile(text);
  const live = new Set();
  const seen = new Set();
  const keyOf = ({ name, version }) => (snapshots.has(`${name}@${version}`) ? `${name}@${version}` : version);
  const follow = (key) => {
    if (seen.has(key)) {
      return;
    }
    seen.add(key);
    live.add(withoutPeers(key));
    const dependencies = snapshots.get(key) ?? [];
    for (const next of dependencies) {
      follow(keyOf(next));
    }
  };
  const apps = [...importers.keys()].filter((importer) => importer.startsWith('apps/'));
  const followImporter = (importer) => {
    if (seen.has(importer)) {
      return;
    }
    seen.add(importer);
    const declared = importers.get(importer) ?? [];
    for (const { name, version, group } of declared) {
      if (group === 'devDependencies') {
        if (buildPackages.has(name)) {
          live.add(withoutPeers(`${name}@${version}`));
        }
      } else if (version.startsWith('link:')) {
        followImporter(path.posix.join(importer, version.slice('link:'.length)));
      } else {
        follow(keyOf({ name, version }));
      }
    }
  };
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
  const { base, head, labels = [] } = JSON.parse(details);
  const files = JSON.parse(listed)
    .flat()
    .map(({ filename, previous_filename: previousPath, patch, changes }) => ({
      path: filename,
      previousPath,
      patch,
      changes,
    }));
  return { files, labels: labels.map(({ name }) => name), baseSha: base?.sha, headSha: head?.sha };
}

async function reasonsInPackages({ files, baseSha, headSha }, directory) {
  if (files.every((file) => file.path !== lockFile)) {
    return [];
  }
  const compared = await api(directory, `${repository}compare/${baseSha}...${headSha}`);
  const lockFileAt = (commit) =>
    api(directory, '-H', 'Accept: application/vnd.github.raw+json', `${repository}contents/${lockFile}?ref=${commit}`);
  const [before, after] = await Promise.all([JSON.parse(compared).merge_base_commit.sha, headSha].map(lockFileAt));
  const moved = changedPackages(livePackages(before), livePackages(after));
  return moved.length > 0 ? [{ kind: packagesKind, because: moved }] : [];
}

export async function careReasons(details, directory) {
  if (details.files.length >= mostFilesListed) {
    return [{ kind: 'too many files for GitHub to list, so any of them', because: [] }];
  }
  return [...reasonsInFiles(details.files), ...(await reasonsInPackages(details, directory))];
}

const mostNamedPerKind = 5;

function lineFor({ kind, because }) {
  const named = because.slice(0, mostNamedPerKind).map((each) => JSON.stringify(each));
  const unnamed = because.length - named.length;
  return `${kind}: ${[...named, ...(unnamed > 0 ? [`and ${unnamed} more`] : [])].join(', ')}`;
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
  if (!shouldLabel || details.labels.includes(careLabel)) {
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
