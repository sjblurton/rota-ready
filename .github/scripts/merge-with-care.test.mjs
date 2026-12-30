import { spawnSync } from 'node:child_process';
import { chmodSync, existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import process from 'node:process';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

const script = path.join(import.meta.dirname, 'merge-with-care.mjs');
const workflow = path.join(import.meta.dirname, '../workflows/merge-with-care.yml');

const database = "the database's structure or its saved data";
const access = 'sign-in, or who can see what';
const packages = 'packages the live app runs on';
const messages = 'emails or texts to real people';
const deploys = 'deploys and production settings';

function lockFileWith(versions = {}) {
  const { express = '5.3.0', qs = '6.14.0', vite = '8.4.5', vitest = '5.1.2', shared = '4.6.7' } = versions;
  const { rolldown = '1.5.0', types = '26.6.12' } = versions;
  return `---
lockfileVersion: '9.0'

importers:

  .:
    configDependencies: {}

---
lockfileVersion: '9.0'

importers:

  apps/api:
    dependencies:
      '@rota-ready/shared':
        specifier: workspace:*
        version: link:../../packages/shared
      express:
        specifier: ^5.3.0
        version: ${express}
    devDependencies:
      vite:
        specifier: ^8.4.5
        version: ${vite}(tsx@4.23.16)
      vitest:
        specifier: ^5.1.2
        version: ${vitest}

  packages/shared:
    dependencies:
      zod:
        specifier: ^4.6.7
        version: ${shared}

snapshots:

  express@${express}:
    dependencies:
      qs: ${qs}
    transitivePeerDependencies:
      - supports-color

  qs@${qs}: {}

  vite@${vite}(tsx@4.23.16):
    dependencies:
      '@types/node': ${types}
      rolldown: ${rolldown}

  rolldown@${rolldown}: {}

  '@types/node@${types}': {}

  vitest@${vitest}: {}

  zod@${shared}: {}
`;
}

let root;

function files(...listed) {
  const answer = listed.map((file) => (typeof file === 'string' ? { filename: file, changes: 1 } : file));
  writeFileSync(path.join(root, 'files.json'), JSON.stringify([answer]));
}

function contents({ before, after }) {
  writeFileSync(path.join(root, 'before'), before);
  writeFileSync(path.join(root, 'after'), after);
}

function wording({ message = 'Your link: {{url}}', person = 'Hi', title = 'Rota' } = {}) {
  return JSON.stringify({
    rota: { title, notify: { whatsApp: { person } } },
    staffLink: { whatsAppMessage: message },
  });
}

function pullRequestIs({ labels = [], body = '', author = 'owner' } = {}) {
  const details = {
    base: { sha: 'base', repo: { owner: { login: 'owner' } } },
    head: { sha: 'head' },
    user: { login: author },
    body,
    labels: labels.map((name) => ({ name })),
  };
  writeFileSync(path.join(root, 'details.json'), JSON.stringify(details));
}

function run(...flags) {
  return spawnSync('node', [script, '12', ...flags], {
    cwd: root,
    encoding: 'utf8',
    env: { ...process.env, PATH: `${root}${path.delimiter}${process.env.PATH}` },
  });
}

const kindsIn = (stdout) => stdout.split('\n').flatMap((line) => /^([^"`]+): "/.exec(line)?.[1] ?? []);

const addedLabel = () => {
  const added = path.join(root, 'added');
  return existsSync(added) ? readFileSync(added, 'utf8') : '';
};

beforeEach(() => {
  root = mkdtempSync(path.join(tmpdir(), 'care-'));
  const gh = path.join(root, 'gh');
  writeFileSync(
    gh,
    [
      '#!/bin/sh',
      'here="$(dirname "$0")"',
      'case "$*" in',
      '  *POST*) echo "$@" > "$here/added" ;;',
      '  */files*) cat "$here/files.json" ;;',
      `  */compare/*) echo '{"merge_base_commit":{"sha":"fork-point"}}' ;;`,
      '  *ref=fork-point*) cat "$here/before" ;;',
      '  *ref=head*) cat "$here/after" ;;',
      '  *) cat "$here/details.json" ;;',
      'esac',
      '',
    ].join('\n'),
  );
  chmodSync(gh, 0o755);
  pullRequestIs();
});

afterEach(() => {
  rmSync(root, { recursive: true, force: true });
});

describe.each([
  ['a migration', 'apps/api/prisma/migrations/1_add/migration.sql', database],
  ['the sign-in check', 'apps/api/src/lib/auth.ts', access],
  ["a Manager's access", 'apps/api/src/routes/managers/set-manager-access/set-manager-access-service.ts', access],
  ["the web app's sign-in form", 'apps/web/src/features/users/components/auth-form/auth-form.tsx', access],
  ['the email sender', 'apps/api/src/lib/email-sender.ts', messages],
  ['the deploy workflow', '.github/workflows/ci.yml', deploys],
  ["the API's settings", 'apps/api/src/start-server.ts', deploys],
  [
    'how a Staff Link is made',
    'apps/api/src/routes/staff-members/regenerate-staff-link/regenerate-staff-link-service.ts',
    access,
  ],
  ['how a Staff Link is shown', 'apps/api/src/routes/staff-members/get-staff-link/get-staff-link-service.ts', access],
  ["a Staff Member's link columns", 'apps/api/src/modules/staff-members/staff-member-service.ts', access],
  ['who belongs to a Venue, in its service', 'apps/api/src/modules/venues/venue-service.ts', access],
  ['who belongs to a Venue, in its data', 'apps/api/src/modules/venues/venue-data.ts', access],
  [
    'whose days worked a Manager sees',
    'apps/api/src/routes/staff-members/get-days-worked/get-days-worked-data.ts',
    access,
  ],
  [
    'which Departments a Manager lists',
    'apps/api/src/routes/departments/list-departments/list-departments-controller.ts',
    access,
  ],
  [
    'which Rota statuses a Manager sees',
    'apps/api/src/routes/rota/get-rota-statuses/get-rota-statuses-controller.ts',
    access,
  ],
  [
    'what a Staff Link points to',
    'apps/web/src/features/staff-links/queries/staff-link-queries/staff-link-queries.ts',
    messages,
  ],
  [
    'what copying a Staff Link gives',
    'apps/web/src/features/staff-links/hooks/copy-staff-link/copy-staff-link.ts',
    messages,
  ],
  [
    'the WhatsApp message with one Staff Link',
    'apps/web/src/features/staff-links/components/staff-link-dialog/whats-app-button/use-whats-app-staff-link/use-whats-app-staff-link.ts',
    messages,
  ],
  [
    'the WhatsApp message after publishing, to one person',
    'apps/web/src/features/rota/components/rota-page/notify-result-list/notify-group/notify-person/share-staff-link/share-staff-link.tsx',
    messages,
  ],
  [
    'the WhatsApp message after publishing, to a group',
    'apps/web/src/features/rota/components/rota-page/notify-result-list/message-group-button/message-group-button.tsx',
    messages,
  ],
  ['how pictures are pushed', '.github/scripts/push-screens.sh', deploys],
  ['what guards the screens token', '.github/scripts/allow-accepting.sh', deploys],
  ['what gates the deploy', '.github/scripts/ci-gate.sh', deploys],
])('when a PR changes %s', (_what, file, kind) => {
  let result;

  beforeEach(() => {
    files(file);
    result = run('--label');
  });

  it('gives the reason', () => {
    expect(kindsIn(result.stdout)).toEqual([kind]);
  });

  it('adds the label', () => {
    expect(addedLabel()).toContain('issues/12/labels -f labels[]=merge with care');
  });
});

describe.each([
  [
    'ordinary code, its tests and a page',
    [
      'apps/api/src/lib/clock.ts',
      'apps/api/src/modules/users/require-user.test.ts',
      'apps/api/src/routes/users/__test__/sign-in.ts',
      'apps/api/src/routes/users/README.md',
    ],
  ],
  [
    'an endpoint but not who may call it',
    [{ filename: 'apps/api/src/routes/roles/add-role/add-role-contract.ts', patch: "+  summary: 'Add',", changes: 1 }],
  ],
  [
    'a package script that is not deployed',
    [{ filename: 'package.json', patch: '+    "lint": "eslint",', changes: 1 }],
  ],
])('when a PR changes %s', (_what, listed) => {
  let result;

  beforeEach(() => {
    files(...listed);
    result = run('--label');
  });

  it('finds no reason', () => {
    expect(result.stdout).toBe('No reason found to merge with care.\n');
  });

  it('adds no label', () => {
    expect(addedLabel()).toBe('');
  });
});

describe('when a PR changes who may call an endpoint', () => {
  let result;

  beforeEach(() => {
    const filename = 'apps/api/src/routes/roles/add-role/add-role-contract.ts';
    files({ filename, patch: "+  access: 'public',", changes: 1 });
    result = run();
  });

  it('gives the reason', () => {
    expect(kindsIn(result.stdout)).toEqual([access]);
  });

  it('adds no label without `--label`', () => {
    expect(addedLabel()).toBe('');
  });
});

describe('when a risky file was renamed away', () => {
  let result;

  beforeEach(() => {
    files({ filename: 'apps/api/src/lib/other.ts', previous_filename: 'apps/api/src/lib/auth.ts', changes: 1 });
    result = run();
  });

  it('gives the reason', () => {
    expect(kindsIn(result.stdout)).toEqual([access]);
  });
});

describe.each([
  ['a package the API runs on', { express: '5.4.0' }, '"express@5.3.0", "express@5.4.0"'],
  ['a package one of those brings in', { qs: '6.15.0' }, '"qs@6.14.0", "qs@6.15.0"'],
  ['a package the shared code runs on', { shared: '4.7.0' }, '"zod@4.6.7", "zod@4.7.0"'],
  ['a package that builds the live app', { vite: '8.5.0' }, '"vite@8.4.5", "vite@8.5.0"'],
  ['only what a build package brings in', { rolldown: '1.5.1' }, '"rolldown@1.5.0", "rolldown@1.5.1"'],
])('when the lock file moves %s', (_what, change, named) => {
  let result;

  beforeEach(() => {
    files('pnpm-lock.yaml');
    contents({ before: lockFileWith(), after: lockFileWith(change) });
    result = run('--label');
  });

  it('names what moved', () => {
    expect(result.stdout).toContain(`${packages}: ${named}`);
  });

  it('adds the label', () => {
    expect(addedLabel()).toContain('merge with care');
  });
});

describe.each([
  ['a package the tests use', { vitest: '5.2.0' }],
  ['the types a build package lists', { types: '26.7.0' }],
])('when the lock file moves only %s', (_what, change) => {
  let result;

  beforeEach(() => {
    files('pnpm-lock.yaml');
    contents({ before: lockFileWith(), after: lockFileWith(change) });
    result = run('--label');
  });

  it('finds no reason', () => {
    expect(result.stdout).toBe('No reason found to merge with care.\n');
  });
});

describe('when the lock file cannot be read', () => {
  let result;

  beforeEach(() => {
    files('pnpm-lock.yaml');
    contents({ before: lockFileWith(), after: 'a new format' });
    result = run('--label');
  });

  it('fails instead of passing the PR', () => {
    expect(result.status).not.toBe(0);
    expect(result.stderr).toContain('its format may have changed');
  });
});

describe('when the PR already has the label', () => {
  beforeEach(() => {
    files('apps/api/src/lib/auth.ts');
    pullRequestIs({ labels: ['merge with care'] });
    run('--label');
  });

  it('does not add it again', () => {
    expect(addedLabel()).toBe('');
  });
});

describe('when a file name holds a line break', () => {
  let result;

  beforeEach(() => {
    files('apps/api/prisma/migrations/a\n::error::not ours');
    result = run();
  });

  it('prints it escaped, on one line', () => {
    expect(result.stdout).toContain(String.raw`migrations/a\n::error::not ours"`);
    expect(result.stdout).not.toMatch(/^::/m);
  });
});

describe.each([
  ['root', 'package.json', '+    "build": "pnpm -r build",'],
  ["API's", 'apps/api/package.json', '-    "start": "node dist/server.mjs",'],
  ['root', 'package.json', '+    "db:migrate": "prisma migrate deploy",'],
])('when a PR changes a deploy script in the %s `package.json`', (_which, filename, patch) => {
  let result;

  beforeEach(() => {
    files({ filename, patch, changes: 1 });
    result = run();
  });

  it('gives the reason', () => {
    expect(kindsIn(result.stdout)).toEqual([deploys]);
  });
});

describe.each([
  ['the Staff Link message', { message: 'Shifts: {{url}}' }],
  ['the message about a Rota', { person: 'Hello' }],
])('when a PR changes %s for WhatsApp', (_what, change) => {
  let result;

  beforeEach(() => {
    files('apps/web/src/i18n/locales/en.json');
    contents({ before: wording(), after: wording(change) });
    result = run();
  });

  it('gives the reason', () => {
    expect(kindsIn(result.stdout)).toEqual([messages]);
  });
});

describe('when a PR changes other wording', () => {
  let result;

  beforeEach(() => {
    files('apps/web/src/i18n/locales/en.json');
    contents({ before: wording(), after: wording({ title: 'The Rota' }) });
    result = run();
  });

  it('finds no reason', () => {
    expect(result.stdout).toBe('No reason found to merge with care.\n');
  });
});

const actualWorkflow = (name) => readFileSync(path.join(path.dirname(workflow), name), 'utf8');
const job = (...lines) => ['jobs:', '  run:', '    runs-on: ubuntu-latest', ...lines, ''].join('\n');
const stepWithValue = ({ command, value }) =>
  job('    steps:', `      - run: ${command}`, '        env:', `          VALUE: \${{ ${value} }}`);
const jobThatMay = (permission) => job('    permissions:', `      ${permission}`);

describe.each([
  ['deploys', stepWithValue({ command: './deploy.sh', value: 'secrets.RENDER_API_DEPLOY_HOOK' })],
  ['migrates the production database', stepWithValue({ command: 'pnpm db:migrate', value: 'secrets.DATABASE_URL' })],
  ['pushes with the screens token', stepWithValue({ command: 'git push', value: 'secrets.SCREENS_PUSH_TOKEN' })],
  ['reads a secret with brackets', stepWithValue({ command: './send.sh', value: "secrets['RESEND_API_KEY']" })],
  ['reads every secret at once', stepWithValue({ command: './send.sh', value: 'toJSON(secrets)' })],
  ['passes every secret on', job('    uses: ./.github/workflows/other.yml', '    secrets: inherit')],
  ['runs in the production environment', job('    environment: production')],
  ['can push code', jobThatMay('contents: write')],
  ['can start other workflows', jobThatMay('actions: write')],
  ['can sign in to a cloud', jobThatMay('id-token: write')],
  ['can write everything', job('    permissions: write-all')],
])('when a PR adds a workflow that %s', (_what, text) => {
  let result;

  beforeEach(() => {
    files('.github/workflows/nightly.yml');
    contents({ before: '', after: text });
    result = run();
  });

  it('gives the reason', () => {
    expect(kindsIn(result.stdout)).toEqual([deploys]);
  });
});

describe.each([
  ['can write to PRs', jobThatMay('pull-requests: write')],
  ['can write to issues', jobThatMay('issues: write')],
  ["uses GitHub's own token", stepWithValue({ command: 'gh pr list', value: 'secrets.GITHUB_TOKEN' })],
])('when a PR adds a workflow that only %s', (_what, text) => {
  let result;

  beforeEach(() => {
    files('.github/workflows/nightly.yml');
    contents({ before: '', after: text });
    result = run();
  });

  it('finds no reason', () => {
    expect(result.stdout).toBe('No reason found to merge with care.\n');
  });
});

describe.each(['merge-with-care.yml', 'audit.yml'])('when a PR changes %s', (name) => {
  let result;

  beforeEach(() => {
    files(`.github/workflows/${name}`);
    contents({ before: '', after: actualWorkflow(name) });
    result = run();
  });

  it('finds no reason', () => {
    expect(result.stdout).toBe('No reason found to merge with care.\n');
  });
});

describe('when a PR changes the workflow that accepts pictures', () => {
  let result;

  beforeEach(() => {
    files('.github/workflows/accept-screens.yml');
    contents({ before: '', after: actualWorkflow('accept-screens.yml') });
    result = run();
  });

  it('gives the reason', () => {
    expect(kindsIn(result.stdout)).toEqual([deploys]);
  });
});

describe.each([
  ["Render's Blueprint, which nothing reads", 'render.yaml'],
  ['an email template pasted in by hand', 'supabase/templates/recovery.html'],
  ["the developer's own error alert", 'apps/api/src/modules/error-records/new-error-alert/new-error-alert.ts'],
])('when a PR changes %s', (_what, file) => {
  let result;

  beforeEach(() => {
    files(file);
    result = run();
  });

  it('finds no reason', () => {
    expect(result.stdout).toBe('No reason found to merge with care.\n');
  });
});

const waiverFor = (name) => `- Leave: no \`merge with care\` label for \`${name}\`, because only a comment moved.`;
const leftUndone = (...lines) => `## Left undone or unchecked\n\n${lines.join('\n')}\n`;
const migration = 'apps/api/prisma/migrations/1_add/migration.sql';
const secondMigration = 'apps/api/prisma/migrations/2_drop/migration.sql';

describe("when the description of the Owner's PR says why a file needs no care", () => {
  let result;

  beforeEach(() => {
    files(migration);
    pullRequestIs({ body: leftUndone(waiverFor(migration)) });
    result = run('--label');
  });

  it('leaves the label off', () => {
    expect(addedLabel()).toBe('');
  });

  it('still lists the reason', () => {
    expect(kindsIn(result.stdout)).toEqual([database]);
  });
});

describe('when the description copies the quotes the script prints round a file', () => {
  beforeEach(() => {
    files(migration);
    pullRequestIs({ body: leftUndone(waiverFor(`"${migration}"`)) });
    run('--label');
  });

  it('leaves the label off', () => {
    expect(addedLabel()).toBe('');
  });
});

describe('when the description names each of two files', () => {
  beforeEach(() => {
    files(migration, secondMigration);
    pullRequestIs({ body: leftUndone(waiverFor(migration), waiverFor(secondMigration)) });
    run('--label');
  });

  it('leaves the label off', () => {
    expect(addedLabel()).toBe('');
  });
});

describe.each([
  ['a second migration', secondMigration],
  ['a risky file of another kind', 'apps/api/src/lib/auth.ts'],
])('when %s turns up beside a waived file', (_what, file) => {
  beforeEach(() => {
    files(migration, file);
    pullRequestIs({ body: leftUndone(waiverFor(migration)) });
    run('--label');
  });

  it('adds the label', () => {
    expect(addedLabel()).toContain('labels[]=merge with care');
  });
});

describe.each([
  ['somebody else wrote it', { body: leftUndone(waiverFor(migration)), author: 'dependabot[bot]' }],
  ['the line is outside Left undone or unchecked', { body: `## What this does\n\n${waiverFor(migration)}\n` }],
  ['the reason is a placeholder', { body: leftUndone(waiverFor(migration).replace(/because .*/, 'because <why>.')) }],
  ['nothing follows "because"', { body: leftUndone(waiverFor(migration).replace(/because .*/, 'because ')) }],
  ['the line is under a later heading', { body: `${leftUndone('None')}\n## Notes\n\n${waiverFor(migration)}\n` }],
  ['the line names no file', { body: leftUndone('- Leave: no `merge with care` label, because it is fine.') }],
])('when a description waives a file but %s', (_what, pullRequest) => {
  beforeEach(() => {
    files(migration);
    pullRequestIs(pullRequest);
    run('--label');
  });

  it('adds the label', () => {
    expect(addedLabel()).toContain('labels[]=merge with care');
  });
});

describe('when a description names a file of a PR with too many files to list', () => {
  beforeEach(() => {
    files(...Array.from({ length: 3000 }, (_, index) => `docs/${index}.md`));
    pullRequestIs({ body: leftUndone(waiverFor('docs/1.md')) });
    run('--label');
  });

  it('adds the label', () => {
    expect(addedLabel()).toContain('labels[]=merge with care');
  });
});

describe("when the workflow's token can write", () => {
  let steps;
  let text;

  beforeEach(() => {
    text = readFileSync(workflow, 'utf8');
    steps = text.split('\n').flatMap((line) => /^\s*(?:- )?((?:uses|run): .*)$/.exec(line)?.[1] ?? []);
  });

  it('starts on pull_request, because GitHub refuses pull_request_target on this repo', () => {
    const [, triggers] = /^on:\n((?: .*\n)+)/m.exec(text);
    expect(triggers).toBe('  pull_request:\n    types: [opened, synchronize, reopened]\n');
  });

  it('runs nothing but the checkout and the script', () => {
    expect(steps).toEqual([
      'uses: actions/checkout@v7',
      'run: node .github/scripts/merge-with-care.mjs "$PR" --label',
      `run: node .github/scripts/merge-with-care.mjs "$PR" && echo "::warning title=Merge with care::A fork's run cannot add the label. If this step gives a reason, add it by hand."`,
    ]);
  });

  it("adds the label only for this repo's own branches, as a fork's token cannot", () => {
    const conditions = text.split('\n').flatMap((line) => /^\s*(?:- )?if: (.*)$/.exec(line)?.[1] ?? []);
    expect(conditions).toEqual([
      'github.event.pull_request.head.repo.full_name == github.repository',
      'github.event.pull_request.head.repo.full_name != github.repository',
    ]);
  });

  it("checks out this repo's default branch and never the PR's code", () => {
    const [, block] = /^ +with:\n((?:(?: {10}.*| *(?:#.*)?)\n)+)/m.exec(text);
    const inputs = block.split('\n').map((line) => line.trim());
    expect(inputs.filter((line) => line && !line.startsWith('#'))).toEqual([
      'ref: ${{ github.event.repository.default_branch }}',
      'sparse-checkout: .github/scripts',
      'persist-credentials: false',
    ]);
    expect(text.match(/\bwith:/g)).toHaveLength(1);
  });
});
