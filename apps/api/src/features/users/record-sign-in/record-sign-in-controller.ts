import type { Request, Response } from 'express';
import type { Identity } from '#src/lib/auth.js';
import { toCurrentUser } from '#src/features/users/current-user-response.js';
import type { RecordSignInService } from './record-sign-in-service.js';

export function recordSignInController(recordSignIn: RecordSignInService) {
  return async (_req: Request, res: Response, identity: Identity) => {
    res.json(toCurrentUser(await recordSignIn(identity)));
  };
}
