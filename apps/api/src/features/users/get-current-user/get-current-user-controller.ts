import type { Request, Response } from 'express';
import type { User } from '#src/generated/prisma/client.js';
import { toCurrentUser } from '#src/features/users/current-user-response.js';
import type { GetCurrentUserService } from './get-current-user-service.js';

export function getCurrentUserController(getCurrentUser: GetCurrentUserService) {
  return (_req: Request, res: Response, user: User) => {
    res.json(toCurrentUser(getCurrentUser(user)));
  };
}
