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

function lockFileWith({ express = '5.3.0', qs = '6.14.0', vite = '8.4.5', vitest = '5.1.2', shared = '4.6.7' } = {}) {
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

  vite@${vite}(tsx@4.23.16): {}

  vitest@${vitest}: {}

  zod@${shared}: {}
`;
}

let root;

function files(...listed) {
  const answer = listed.map((file) => (typeof file === 'string' ? { filename: file, changes: 1 } : file));
  writeFileSync(path.join(root, 'files.json'), JSON.stringify([answer]));
}

function lockFiles({ before, after }) {
  writeFileSync(path.join(root, 'before.yaml'), before);
  writeFileSync(path.join(root, 'after.yaml'), after);
}

function labelledAlready(...names) {
  const details = { base: { sha: 'base' }, head: { sha: 'head' }, labels: names.map((name) => ({ name })) };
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
      '  *ref=fork-point*) cat "$here/before.yaml" ;;',
      '  *ref=head*) cat "$here/after.yaml" ;;',
      '  *) cat "$here/details.json" ;;',
      'esac',
      '',
    ].join('\n'),
  );
  chmodSync(gh, 0o755);
  labelledAlready();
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
  ["an email's template", 'supabase/templates/recovery.html', messages],
  ['the deploy workflow', '.github/workflows/ci.yml', deploys],
  ["the API's settings", 'apps/api/src/start-server.ts', deploys],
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
    ],
  ],
  [
    'an endpoint but not who may call it',
    [{ filename: 'apps/api/src/routes/roles/add-role/add-role-contract.ts', patch: "+  summary: 'Add',", changes: 1 }],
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
])('when the lock file moves %s', (_what, change, named) => {
  let result;

  beforeEach(() => {
    files('pnpm-lock.yaml');
    lockFiles({ before: lockFileWith(), after: lockFileWith(change) });
    result = run('--label');
  });

  it('names what moved', () => {
    expect(result.stdout).toContain(`${packages}: ${named}`);
  });

  it('adds the label', () => {
    expect(addedLabel()).toContain('merge with care');
  });
});

describe('when the lock file moves only a package the tests use', () => {
  let result;

  beforeEach(() => {
    files('pnpm-lock.yaml');
    lockFiles({ before: lockFileWith(), after: lockFileWith({ vitest: '5.2.0' }) });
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
    lockFiles({ before: lockFileWith(), after: 'a new format' });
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
    labelledAlready('merge with care');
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

  it('prints it on one line', () => {
    expect(result.stdout).not.toMatch(/^::/m);
  });
});

describe("when the workflow's token can write", () => {
  const text = readFileSync(workflow, 'utf8');

  it("checks out the default branch and never the PR's code", () => {
    expect(text.match(/ref: .*/g)).toEqual(['ref: ${{ github.event.repository.default_branch }}']);
  });
});
