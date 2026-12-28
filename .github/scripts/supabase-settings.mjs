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

function recordPath() {
  return path.join(gitPath('--git-common-dir'), 'supabase-started-with.json');
}

function isLinkedWorktree() {
  return gitPath('--git-dir') !== gitPath('--git-common-dir');
}

function authContainer() {
  const [, project] = /^project_id = "(.+)"/m.exec(readFileSync(config, 'utf8'));
  const listed = execFileSync(
    'docker',
    ['ps', '--all', '--no-trunc', '--filter', `name=^supabase_auth_${project}$`, '--format', '{{.ID}} {{.State}}'],
    { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'], timeout: 2000 },
  );
  const [id, state] = listed.trim().split(' ', 2);

  return { id, isRunning: state === 'running' };
}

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

  const before = unlessItFails(authContainer);
  const settings = unlessItFails(settingsFingerprint);
  const { status, error } = spawnSync('supabase', ['start', ...startArguments], { stdio: 'inherit' });
  if (error) {
    process.stderr.write(`${error.message}\n`);
  }
  if (status !== 0) {
    process.exitCode = status ?? 1;
    return;
  }

  const after = unlessItFails(authContainer);
  if (!before || !settings || !after?.isRunning || after.id === before.id) {
    return;
  }

  unlessItFails(() => writeFileSync(recordPath(), JSON.stringify({ container: after.id, settings })));
}

function check() {
  const record = JSON.parse(readFileSync(recordPath(), 'utf8'));
  const settings = settingsFingerprint();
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
  process.stderr.write(
    [
      '',
      ...(isLinkedWorktree()
        ? [
            'WARNING: local Supabase, which every checkout shares, has different settings from this worktree:',
            ...changedLines,
            'To try these, check this branch out in the main checkout.',
          ]
        : [
            'WARNING: local Supabase is running with different settings from the ones in this folder:',
            ...changedLines,
            'To load these, run here: pnpm db:stop && pnpm db:start',
          ]),
      '',
    ].join('\n'),
  );
}

const [command, ...commandArguments] = process.argv.slice(2);

if (command === 'start') {
  start(commandArguments);
}

if (command === 'check') {
  unlessItFails(check);
}
