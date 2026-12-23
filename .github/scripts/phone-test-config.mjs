import { existsSync } from 'node:fs';
import path from 'node:path';
import { networkInterfaces } from 'node:os';
import { isLocalUrl } from '../../apps/api/src/dev-seed/local-only.ts';
import { run } from './phone-test-run.mjs';

const VIRTUAL_INTERFACE = /^(docker|br-|veth|virbr|tun|tap|wg|tailscale)/;
const PRIVATE_ADDRESS = /^(10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.)/;
const TUNNEL_VARIABLES = ['PHONE_TEST_HOSTNAME', 'PHONE_TEST_TUNNEL', 'PHONE_TEST_CREDENTIALS_FILE'];

function isLocalValue(value) {
  return typeof value === 'string' && isLocalUrl(value);
}

export const OUTSIDE_SERVICES_OFF = {
  DRAFT_ENABLED: 'false',
  ANTHROPIC_API_KEY: '',
  ANTHROPIC_BASE_URL: '',
  SMTP_URL: 'smtp://127.0.0.1:54325',
};

function isSet(value) {
  return typeof value === 'string' && value !== '';
}

export function problemWithLocalServices(env) {
  const names = ['DATABASE_URL', 'SUPABASE_URL'];
  const notLocal = names.filter((name) => !isLocalValue(env[name]));
  if (notLocal.length === 0) {
    return;
  }
  return `${notLocal.join(' and ')} must point at this machine. The phone test never uses the live database or sign-in service.`;
}

export function tunnelSettings(env) {
  const missing = TUNNEL_VARIABLES.filter((name) => !isSet(env[name]));
  if (missing.length > 0) {
    return { problem: `Set ${missing.join(', ')} in .env first (see .env.example), or run pnpm phone-test:setup.` };
  }
  return {
    hostname: env.PHONE_TEST_HOSTNAME,
    tunnel: env.PHONE_TEST_TUNNEL,
    credentialsFile: env.PHONE_TEST_CREDENTIALS_FILE,
    cloudflared: env.PHONE_TEST_CLOUDFLARED ?? 'cloudflared',
  };
}

export function wifiAddress({ env, interfaces = networkInterfaces() }) {
  if (env.PHONE_TEST_WIFI_ADDRESS) {
    return env.PHONE_TEST_WIFI_ADDRESS;
  }
  const addresses = Object.entries(interfaces)
    .filter(([name]) => !VIRTUAL_INTERFACE.test(name))
    .flatMap(([, entries]) => entries)
    .filter((entry) => entry && entry.family === 'IPv4' && !entry.internal)
    .map((entry) => entry.address);
  return addresses.find((address) => PRIVATE_ADDRESS.test(address));
}

const PROXY_FILE = '.github/scripts/phone-test-proxy.mjs';

function isChangedByPr({ worktreeDirectory, env }) {
  const changed = run({
    description: 'Checking whether the PR changes the proxy',
    command: 'git',
    args: ['diff', '--name-only', 'origin/main...HEAD', '--', PROXY_FILE],
    cwd: worktreeDirectory,
    env,
  });
  return changed.trim() !== '';
}

export function proxyScript({ repoRoot, worktreeDirectory, env }) {
  const isChangedInCopy =
    existsSync(path.join(worktreeDirectory, PROXY_FILE)) && isChangedByPr({ worktreeDirectory, env });
  return path.join(isChangedInCopy ? worktreeDirectory : repoRoot, PROXY_FILE);
}
