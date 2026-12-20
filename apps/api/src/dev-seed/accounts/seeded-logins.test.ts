import { describe, expect, it } from 'vitest';
import { loginBlock, seededEmails } from './seeded-logins.js';

describe('the login block after pnpm dev:seed', () => {
  it('shows the Owner, the Manager, the password and the web address', () => {
    expect(loginBlock({ emails: seededEmails(undefined), webUrl: 'http://localhost:5173' })).toBe(
      [
        '',
        '============================================',
        '  Log in to the seeded app',
        '============================================',
        '  Email     dev@seeded.com',
        '  Email     manager@seeded.com',
        '  Password  seeded',
        '  Web app   http://localhost:5173',
        '============================================',
      ].join('\n'),
    );
  });
});

describe('the login block after pnpm dev:seed 756', () => {
  it('also shows the ticket login', () => {
    expect(loginBlock({ emails: seededEmails('756'), webUrl: 'http://localhost:5173' })).toBe(
      [
        '',
        '============================================',
        '  Log in to the seeded app',
        '============================================',
        '  Email     dev@seeded.com',
        '  Email     manager@seeded.com',
        '  Email     756@seeded.com',
        '  Password  seeded',
        '  Web app   http://localhost:5173',
        '============================================',
      ].join('\n'),
    );
  });
});
