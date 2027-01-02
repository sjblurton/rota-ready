import { spawnSync } from 'node:child_process';
import { chmodSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import process from 'node:process';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

const script = path.join(import.meta.dirname, 'pr-check.mjs');
const ciScript = path.join(import.meta.dirname, 'check-pr-description.mjs');
const noGaps = '## Left undone or unchecked\n\nNone\n';
const atTheLimit = `${'word '.repeat(395)}\n\n${noGaps}`;
const overTheLimit = `word ${atTheLimit}`;

let root;

beforeEach(() => {
  root = mkdtempSync(path.join(tmpdir(), 'pr-check-'));
});

afterEach(() => {
  rmSync(root, { recursive: true, force: true });
});

function pullRequestOnGitHub({ files, login = 'sjblurton', body = '' }) {
  const owner = { login: 'sjblurton' };
  const details = { user: { login }, base: { repo: { owner } }, body, created_at: '2027-02-01T00:00:00Z', labels: [] };
  writeFileSync(path.join(root, 'details.json'), JSON.stringify(details));
  writeFileSync(path.join(root, 'files.json'), JSON.stringify([files.map((filename) => ({ filename, changes: 1 }))]));
  const gh = path.join(root, 'gh');
  writeFileSync(
    gh,
    '#!/bin/sh\ncase "$*" in\n  */files*) cat "$(dirname "$0")/files.json" ;;\n  *) cat "$(dirname "$0")/details.json" ;;\nesac\n',
  );
  chmodSync(gh, 0o755);
}

function run(...programArguments) {
  return spawnSync('node', [script, ...programArguments], {
    encoding: 'utf8',
    env: { ...process.env, PATH: `${root}${path.delimiter}${process.env.PATH}` },
  });
}

function check({ body, number }) {
  const file = path.join(root, 'body.md');
  writeFileSync(file, body);
  return run(...[file, number].filter(Boolean));
}

describe('when no file is named', () => {
  let result;

  beforeEach(() => {
    result = run();
  });

  it('says how to use it', () => {
    expect(result.stderr).toBe('Usage: pnpm pr:check <file> [PR number]\n');
  });
});

describe('when the file is not there', () => {
  let result;
  let file;

  beforeEach(() => {
    file = path.join(root, 'mistyped.md');
    result = run(file);
  });

  it('says so in one line', () => {
    expect(result.stderr).toBe(`No file at ${file}.\n`);
  });

  it('fails', () => {
    expect(result.status).toBe(1);
  });
});

describe.each([
  ['at the limit', atTheLimit, { status: 0, words: 400 }],
  ['over the limit', overTheLimit, { status: 1, words: 401 }],
])('when the body is %s', (_what, body, { status, words }) => {
  let result;
  let ci;

  beforeEach(() => {
    result = check({ body });
    const pullRequest = { body, user: { login: 'sjblurton' }, created_at: '2027-02-01T00:00:00Z' };
    ci = spawnSync('node', [ciScript], { input: JSON.stringify(pullRequest), encoding: 'utf8' });
  });

  it("gives CI's answer", () => {
    expect([result.status, ci.status]).toEqual([status, status]);
  });

  it('prints the word count', () => {
    expect(result.stdout).toContain(`Words: ${words}.`);
  });

  it("prints CI's limit", () => {
    expect(result.stdout).toContain("CI's limit is 400.");
  });
});

describe.each([
  ['an unsettled bullet', '## Left undone or unchecked\n\n- Focus is lost\n', '- Focus is lost'],
  ['no list of gaps', 'Closes #1\n', 'No `## Left undone or unchecked` heading'],
  ['a care box with a part missing', `> [!CAUTION]\n> **Merge with care: a.**\n\n${noGaps}`, '**How to undo it:**'],
  ['its only ticket in backticks', `\`Closes #12\`\n\n${noGaps}`, 'names a ticket only where it reads as code'],
  ['its only ticket in a comment', `<!-- Closes #12 -->\n\n${noGaps}`, 'names a ticket only where it reads as code'],
])('when the body has %s', (_what, body, refusal) => {
  let result;

  beforeEach(() => {
    result = check({ body });
  });

  it('fails', () => {
    expect(result.status).toBe(1);
  });

  it('says what the hook would refuse', () => {
    expect(result.stderr).toContain(refusal);
  });
});

describe.each([
  ['a migration', 'apps/api/prisma/migrations/1_a/migration.sql', '**Merge with care:**'],
  ['a screen', 'apps/web/src/app.tsx', '`## What the browser reviewer tried` is missing or empty'],
])('when the open PR changes %s', (_what, file, refusal) => {
  let result;

  beforeEach(() => {
    pullRequestOnGitHub({ files: [file] });
    result = check({ body: noGaps, number: '12' });
  });

  it('says what the body lacks for it', () => {
    expect(result.stderr).toContain(refusal);
  });
});

describe('when the new body waives the care its published body did not', () => {
  let result;

  beforeEach(() => {
    const file = 'apps/api/prisma/migrations/1_a/migration.sql';
    pullRequestOnGitHub({ files: [file], body: noGaps });
    const body = `## Left undone or unchecked\n\n- Leave: no \`merge with care\` label for \`${file}\`, because it only renames.\n`;
    result = check({ body, number: '12' });
  });

  it('asks for no care box', () => {
    expect(result.stderr).toBe('');
  });
});

describe("when the open PR is Dependabot's", () => {
  let result;

  beforeEach(() => {
    pullRequestOnGitHub({ files: ['mise.lock'], login: 'dependabot[bot]' });
    result = check({ body: overTheLimit, number: '12' });
  });

  it('passes a long body, as CI does', () => {
    expect(result.status).toBe(0);
  });
});
