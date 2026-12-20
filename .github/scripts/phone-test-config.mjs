import { networkInterfaces } from 'node:os';
import { isLocalUrl } from '../../apps/api/src/dev-seed/local-only.ts';

const VIRTUAL_INTERFACE = /^(docker|br-|veth|virbr|tun|tap|wg|tailscale)/;
const PRIVATE_ADDRESS = /^(10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.)/;

function isLocalValue(value) {
  return typeof value === 'string' && isLocalUrl(value);
}

export const OUTSIDE_SERVICES_OFF = {
  DRAFT_ENABLED: 'false',
  ANTHROPIC_API_KEY: '',
  ANTHROPIC_BASE_URL: '',
  SMTP_URL: 'smtp://127.0.0.1:54325',
  BANK_HOLIDAYS_URL: 'http://127.0.0.1:1/bank-holidays.json',
};

export function problemWithLocalServices(env) {
  const names = ['DATABASE_URL', 'SUPABASE_URL'];
  const notLocal = names.filter((name) => !isLocalValue(env[name]));
  if (notLocal.length === 0) {
    return;
  }
  return `${notLocal.join(' and ')} must point at this machine. The phone test never uses the live database or sign-in service.`;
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
