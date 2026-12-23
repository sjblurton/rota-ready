import { existsSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { homedir } from 'node:os';
import path from 'node:path';
import process from 'node:process';

export function stateDirectory() {
  const directory =
    process.env.PHONE_TEST_STATE_DIR ?? path.join(homedir(), '.local', 'state', 'rota-ready-phone-test');
  mkdirSync(directory, { recursive: true, mode: 0o700 });
  return directory;
}

function recordFile({ stateDir, pr }) {
  return path.join(stateDir, `pr-${pr}.json`);
}

export function logFile({ stateDir, pr, name }) {
  return path.join(stateDir, `pr-${pr}-${name}.log`);
}

export function readRecord({ stateDir, pr }) {
  const file = recordFile({ stateDir, pr });
  if (!existsSync(file)) {
    return;
  }
  return JSON.parse(readFileSync(file, 'utf8'));
}

export function readAllRecords({ stateDir }) {
  return readdirSync(stateDir)
    .filter((name) => /^pr-[^-]+\.json$/.test(name))
    .flatMap((name) => {
      try {
        return [JSON.parse(readFileSync(path.join(stateDir, name), 'utf8'))];
      } catch {
        process.stderr.write(`Skipping ${path.join(stateDir, name)}: it is not valid JSON.\n`);
        return [];
      }
    });
}

export function saveRecord({ stateDir, pr }, record) {
  writeFileSync(recordFile({ stateDir, pr }), JSON.stringify(record), { mode: 0o600 });
}

export function tunnelConfigFile({ stateDir, pr }) {
  return path.join(stateDir, `pr-${pr}-cloudflared.yml`);
}

export function removeRecord({ stateDir, pr }) {
  rmSync(recordFile({ stateDir, pr }), { force: true });
  rmSync(tunnelConfigFile({ stateDir, pr }), { force: true });
}
