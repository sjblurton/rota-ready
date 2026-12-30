import { beforeEach, describe, expect, it } from 'vitest';
import { reviewServers } from './review-servers.ts';

const journey = [
  { command: 'web', env: { PORT: '1' } },
  { command: 'api', env: { PORT: '2', OPERATOR_EMAILS: 'e2e@example.com' } },
];

describe.each([
  ['no seed', undefined, 'dev@seeded.com'],
  ['a ticket seed', '123', 'dev@seeded.com,123@seeded.com'],
])('when the brief has %s', (_what, seed, emails) => {
  let servers: typeof journey;

  beforeEach(() => {
    servers = reviewServers(journey, seed);
  });

  it('lets those sign-ins open the Operator screen', () => {
    expect(servers[1]?.env.OPERATOR_EMAILS).toBe(emails);
  });

  it('changes nothing else', () => {
    expect(servers).toEqual([
      { command: 'web', env: { PORT: '1' } },
      { command: 'api', env: { PORT: '2', OPERATOR_EMAILS: expect.any(String) as string } },
    ]);
  });
});
