// Warns when local Supabase has older settings than this folder's. Supabase reads config.toml
// when it starts, and misses an email template that switching branches replaces.
//
// When it runs: `pnpm db:start` runs `start`, and `pnpm dev` (so `pnpm dev:seed` too) runs `check`.
//
// How to use it, from the repo root:
//   node .github/scripts/supabase-settings.mjs start [options for supabase start]
//     runs `supabase start` and records the settings it started with
//   node .github/scripts/supabase-settings.mjs check
//     compares this folder with the record and warns, without ever failing

import { execFileSync, spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { readdirSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import process from 'node:process';

const config = path.join('supabase', 'config.toml');
const templates = path.join('supabase', 'templates');

function settingsFingerprint() {
  const files = [
    config,
    ...readdirSync(templates)
      .toSorted()
      .map((name) => path.join(templates, name)),
  ];

  return Object.fromEntries(files.map((file) => [file, createHash('sha256').update(readFileSync(file)).digest('hex')]));
}

function gitPath(option) {
  return execFileSync('git', ['rev-parse', '--path-format=absolute', option], { encoding: 'utf8' }).trim();
}

// Every worktree shares one Supabase, so the record goes in the git directory they all share.
function recordPath() {
  return path.join(gitPath('--git-common-dir'), 'supabase-started-with.json');
}

// In a worktree, git's own directory differs from the shared one.
function isLinkedWorktree() {
  return gitPath('--git-dir') !== gitPath('--git-common-dir');
}

// Supabase's login container. Stopping Supabase removes it and starting makes a new one, so its
// id says which start a record belongs to. `id` is empty when there is no container.
function authContainer() {
  // The `project_id = "..."` line, which names the containers.
  const [, project] = /^project_id = "(.+)"/m.exec(readFileSync(config, 'utf8'));
  const listed = execFileSync(
    'docker',
    ['ps', '--all', '--no-trunc', '--filter', `name=^supabase_auth_${project}$`, '--format', '{{.ID}} {{.State}}'],
    { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'], timeout: 2000 },
  );
  const [id, state] = listed.trim().split(' ', 2);

  return { id, isRunning: state === 'running' };
}

// The warning is only a help: when Docker, git or a file can't be read, say nothing.
function unlessItFails(read) {
  try {
    return read();
  } catch {
    return;
  }
}

function start(startArguments) {
  if (unlessItFails(isLinkedWorktree)) {
    process.stderr.write(
      'WARNING: this is a worktree. Supabase reads files from the folder it starts in, so start it from the main checkout.\n',
    );
  }

  const containerBefore = unlessItFails(authContainer);
  const settings = unlessItFails(settingsFingerprint);
  const { status, error } = spawnSync('supabase', ['start', ...startArguments], { stdio: 'inherit' });
  if (error) {
    process.stderr.write(`${error.message}\n`);
  }
  if (status !== 0) {
    process.exitCode = status ?? 1;
  }

  // Record only a container this run made, even if the run then failed: Supabase can carry on
  // starting, and a second try keeps the same container. One that was already there started with
  // settings nobody read, so its record, if any, is left alone.
  const containerAfter = unlessItFails(authContainer);
  if (!containerBefore || !settings || !containerAfter?.id || containerAfter.id === containerBefore.id) {
    return;
  }

  unlessItFails(() => writeFileSync(recordPath(), JSON.stringify({ container: containerAfter.id, settings })));
}

function check() {
  const record = JSON.parse(readFileSync(recordPath(), 'utf8'));
  const settings = settingsFingerprint();
  // The files of both, so an added or removed template counts.
  const changed = Object.keys({ ...record.settings, ...settings }).filter(
    (file) => record.settings[file] !== settings[file],
  );
  if (changed.length === 0) {
    return;
  }

  const { id, isRunning } = authContainer();
  if (!isRunning || id !== record.container) {
    return;
  }

  const changedLines = changed.map((file) => `  ${file}`);
  const warning = isLinkedWorktree()
    ? [
        'WARNING: local Supabase, which every checkout shares, has different settings from this worktree:',
        ...changedLines,
        'To try these, check this branch out in the main checkout.',
      ]
    : [
        'WARNING: local Supabase is running with different settings from the ones in this folder:',
        ...changedLines,
        'To load these, run here: pnpm db:stop && pnpm db:start',
      ];
  process.stderr.write(['', ...warning, ''].join('\n'));
}

const [command, ...commandArguments] = process.argv.slice(2);

if (command === 'start') {
  start(commandArguments);
}

if (command === 'check') {
  unlessItFails(check);
}
