import { apiErrorCode } from '@rota-ready/shared';
import type { Request, RequestHandler } from 'express';
import type { User } from '#src/generated/prisma/client.js';
import { identify, type AuthConfig, type HandlerWith } from '#src/lib/auth.js';
import type { Db } from '#src/lib/db.js';
import { sendError } from '#src/lib/http-errors.js';
import { refuse, type Refused } from '#src/lib/service-result.js';
import { createUserService } from './user-service.js';

export async function signedInUserOf(
  req: Request,
  config: AuthConfig,
  db: Db,
): Promise<{ ok: true; user: User } | Refused<'unauthorized' | 'forbidden'>> {
  const identity = await identify(req, config);
  if (!identity) return refuse(apiErrorCode.unauthorized);
  const user = await createUserService({ db }).find(identity.userId);
  if (!user) return refuse(apiErrorCode.forbidden);
  return { ok: true, user };
}

export function withUser(config: AuthConfig, db: Db, handler: HandlerWith<User>): RequestHandler {
  return async (req, res) => {
    const found = await signedInUserOf(req, config, db);
    if (!found.ok) {
      sendError(res, found.code);
      return;
    }
    await handler(req, res, found.user);
  };
}
