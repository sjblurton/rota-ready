import { existsSync } from 'node:fs';
import { stopProcess } from './phone-test-processes.mjs';
import { readRecord, removeRecord } from './phone-test-records.mjs';
import { run } from './phone-test-run.mjs';

async function stopRecordedProcesses(record) {
  const outcomes = [];
  for (const recorded of record.processes.toReversed()) {
    outcomes.push({ name: recorded.name, outcome: await stopProcess(recorded) });
  }
  return outcomes;
}

function removeCopy({ record, repoRoot, env }) {
  if (record.worktreeDirectory && existsSync(record.worktreeDirectory)) {
    run({
      description: 'Removing the PR copy',
      command: 'git',
      args: ['worktree', 'remove', '--force', record.worktreeDirectory],
      cwd: repoRoot,
      env,
    });
  }
  if (record.databaseName) {
    run({
      description: 'Dropping the PR database',
      command: 'pnpm',
      args: ['--filter', '@rota-ready/api', 'phone-test:database', 'drop', record.databaseName],
      cwd: repoRoot,
      env,
    });
  }
}

export async function stopPhoneTest({ pr, stateDir, repoRoot, env, shouldForgetOthers = false }) {
  const record = readRecord({ stateDir, pr });
  if (!record) {
    return { isStopped: true, lines: [`Nothing is recorded as running for PR ${pr}.`] };
  }
  const outcomes = await stopRecordedProcesses(record);
  const lines = outcomes.map(({ name, outcome }) => `${name}: ${outcome}`);
  if (outcomes.some(({ outcome }) => outcome === 'still running')) {
    return {
      isStopped: false,
      lines: [...lines, 'Something is still running. The record is kept: run the stop command again.'],
    };
  }
  const others = outcomes.filter(
    ({ outcome }) => outcome.startsWith('left alone') || outcome.startsWith('not allowed'),
  );
  if (!shouldForgetOthers && others.length > 0) {
    return {
      isStopped: false,
      lines: [
        ...lines,
        `${others.map(({ name }) => name).join(' and ')} was not stopped, for the reasons above. The record, the copy and the database are kept.`,
        `Stop it yourself if it is still running, then run pnpm phone-test:stop ${pr} again. If you are sure it is gone, or not ours, run pnpm phone-test:stop ${pr} --forget to leave it alone and finish the cleanup.`,
      ],
    };
  }
  removeCopy({ record, repoRoot, env });
  removeRecord({ stateDir, pr });
  return { isStopped: true, lines: [...lines, `Removed the copy and the database of PR ${pr}.`] };
}
