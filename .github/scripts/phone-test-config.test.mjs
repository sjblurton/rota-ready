import { describe, expect, it } from 'vitest';
import { OUTSIDE_SERVICES_OFF, problemWithLocalServices, wifiAddress } from './phone-test-config.mjs';

const LOCAL = {
  DATABASE_URL: 'postgresql://postgres:postgres@127.0.0.1:54322/postgres',
  SUPABASE_URL: 'http://127.0.0.1:54321',
};

describe('problemWithLocalServices', () => {
  describe('when both addresses are on this machine', () => {
    it('finds no problem', () => {
      expect(problemWithLocalServices(LOCAL)).toBeUndefined();
    });
  });

  describe('when the database is not on this machine', () => {
    it('names DATABASE_URL', () => {
      expect(
        problemWithLocalServices({ ...LOCAL, DATABASE_URL: 'postgresql://u:p@db.example.com:5432/app' }),
      ).toContain('DATABASE_URL must');
    });
  });

  describe('when the sign-in service is not on this machine', () => {
    it('names SUPABASE_URL', () => {
      expect(problemWithLocalServices({ ...LOCAL, SUPABASE_URL: 'https://auth.example.com' })).toContain(
        'SUPABASE_URL must',
      );
    });
  });

  describe('when an address is missing', () => {
    it('refuses', () => {
      expect(problemWithLocalServices({ DATABASE_URL: LOCAL.DATABASE_URL })).toContain('SUPABASE_URL must');
    });
  });
});

describe('wifiAddress', () => {
  const interfaces = {
    lo: [{ family: 'IPv4', address: '127.0.0.1', internal: true }],
    docker0: [{ family: 'IPv4', address: '172.17.0.1', internal: false }],
    tailscale0: [{ family: 'IPv4', address: '10.64.0.2', internal: false }],
    veth1a2b: [{ family: 'IPv4', address: '172.18.0.1', internal: false }],
    wlan0: [
      { family: 'IPv6', address: 'fe80::1', internal: false },
      { family: 'IPv4', address: '192.168.1.20', internal: false },
    ],
  };

  describe('when the setting names an address', () => {
    it('uses it', () => {
      expect(wifiAddress({ env: { PHONE_TEST_WIFI_ADDRESS: '10.0.0.5' }, interfaces })).toBe('10.0.0.5');
    });
  });

  describe('when the computer has a home network address', () => {
    it('skips Docker, VPN and other virtual interfaces and picks the private IPv4 address', () => {
      expect(wifiAddress({ env: {}, interfaces })).toBe('192.168.1.20');
    });
  });

  describe('when the computer has no private address', () => {
    it('finds none', () => {
      expect(wifiAddress({ env: {}, interfaces: { lo: interfaces.lo } })).toBeUndefined();
    });
  });
});

describe('OUTSIDE_SERVICES_OFF', () => {
  it('turns Draft with AI off and takes away the Claude key and address', () => {
    expect(OUTSIDE_SERVICES_OFF).toMatchObject({
      DRAFT_ENABLED: 'false',
      ANTHROPIC_API_KEY: '',
      ANTHROPIC_BASE_URL: '',
    });
  });

  it('sends email to the local mail catcher', () => {
    expect(OUTSIDE_SERVICES_OFF.SMTP_URL).toBe('smtp://127.0.0.1:54325');
  });

  it('points the bank holiday source at nothing outside this machine', () => {
    expect(new URL(OUTSIDE_SERVICES_OFF.BANK_HOLIDAYS_URL).hostname).toBe('127.0.0.1');
  });
});
