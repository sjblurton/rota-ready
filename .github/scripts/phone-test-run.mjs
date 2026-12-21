import { execFileSync } from 'node:child_process';
import { createServer } from 'node:net';

const OUTPUT_LINES_SHOWN = 15;

export function run({ description, command, args, cwd, env }) {
  try {
    return execFileSync(command, args, { cwd, env, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] });
  } catch (error) {
    const output = `${error.stdout ?? ''}${error.stderr ?? ''}`
      .trim()
      .split('\n')
      .slice(-OUTPUT_LINES_SHOWN)
      .join('\n');
    throw new Error(`${description} failed.\n${output}`, { cause: error });
  }
}

function listenOnFreePort() {
  return new Promise((resolve, reject) => {
    const server = createServer();
    server.on('error', reject);
    server.listen(0, '127.0.0.1', () => resolve(server));
  });
}

export async function pickFreePorts(count) {
  const servers = await Promise.all(Array.from({ length: count }, listenOnFreePort));
  const ports = servers.map((server) => server.address().port);
  await Promise.all(servers.map((server) => new Promise((resolve) => server.close(resolve))));
  return ports;
}

export async function pickFreePort() {
  const [port] = await pickFreePorts(1);
  return port;
}
