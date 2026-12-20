import { apiErrorCode } from '@rota-ready/shared';
import type { Request } from 'express';
import { identify, type AuthConfig } from '#src/lib/auth.js';
import type { Db } from '#src/lib/db.js';
import { found, refuse } from '#src/lib/service-result.js';
import { createUserService } from './user-service.js';

export async function signedInUserOf(req: Request, config: AuthConfig, db: Db) {
  const identity = await identify(req, config);
  if (!identity) {
    return refuse(apiErrorCode.unauthorized);
  }
  const user = await createUserService({ db }).find(identity.userId);
  if (!user) {
    return refuse(apiErrorCode.forbidden);
  }
  return found({ user });
}
