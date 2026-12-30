import { operatorEmails, type Brief } from './brief.ts';

type Server = { env?: Record<string, string> };

export function reviewServers<Journey extends Server>(servers: Journey[], seed: Brief['seed']) {
  return servers.map((server) =>
    server.env?.OPERATOR_EMAILS === undefined
      ? server
      : { ...server, env: { ...server.env, OPERATOR_EMAILS: operatorEmails(seed) } },
  );
}
