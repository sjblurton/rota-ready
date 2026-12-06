import { beforeEach, describe, expect, it } from 'vitest';
import { isLocalUrl } from './local-only.js';

describe('isLocalUrl', () => {
  let local: boolean;

  describe.each([
    'postgresql://postgres:postgres@127.0.0.1:54322/postgres',
    'postgresql://postgres:postgres@localhost:54322/postgres',
    'http://[::1]:54321',
  ])('when the URL is on this machine (%s)', (url) => {
    beforeEach(() => {
      local = isLocalUrl(url);
    });

    it('counts it as local', () => {
      expect(local).toBe(true);
    });
  });

  describe.each([
    'postgresql://postgres.abcdefgh:secret@aws-0-eu-west-2.pooler.supabase.com:6543/postgres',
    'https://abcdefgh.supabase.co',
    'postgresql://postgres:postgres@127.0.0.1.example.com:5432/postgres',
  ])('when the URL is on another host (%s)', (url) => {
    beforeEach(() => {
      local = isLocalUrl(url);
    });

    it('refuses it as not local', () => {
      expect(local).toBe(false);
    });
  });
});
