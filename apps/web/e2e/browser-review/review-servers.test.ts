import { describe, expect, it } from 'vitest';
import { reviewServers } from './review-servers.ts';

const journey = [
  { command: 'web', env: { PORT: '1' } },
  { command: 'api', env: { PORT: '2', OPERATOR_EMAILS: 'e2e@example.com' } },
];

describe.each([
  ['no seed', undefined, 'dev@seeded.com'],
  ['a ticket seed', '123', 'dev@seeded.com,123@seeded.com'],
])('when the brief has %s', (_what, seed, emails) => {
  it('lets those sign-ins open the Operator screen, changing nothing else', () => {
    expect(reviewServers(journey, seed)).toEqual([
      { command: 'web', env: { PORT: '1' } },
      { command: 'api', env: { PORT: '2', OPERATOR_EMAILS: emails } },
    ]);
  });
});
