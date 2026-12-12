import { Router } from 'express';
import { withIdentity, type AuthConfig } from '#src/lib/auth.js';
import type { Db } from '#src/lib/db.js';
import { getCurrentUserController } from '#src/features/users/get-current-user/get-current-user-controller.js';
import { createGetCurrentUserService } from '#src/features/users/get-current-user/get-current-user-service.js';
import { recordSignInController } from '#src/features/users/record-sign-in/record-sign-in-controller.js';
import { createRecordSignInService } from '#src/features/users/record-sign-in/record-sign-in-service.js';
import { withUser } from './require-user.js';

export function userRouter({ db, authConfig }: { db: Db; authConfig: AuthConfig }): Router {
  const router = Router();
  router.put('/', withIdentity(authConfig, recordSignInController(createRecordSignInService({ db }))));
  router.get('/', withUser(authConfig, db, getCurrentUserController(createGetCurrentUserService())));
  return router;
}
