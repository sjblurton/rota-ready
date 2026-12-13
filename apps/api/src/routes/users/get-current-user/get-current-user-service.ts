import type { User } from '#src/generated/prisma/client.js';

export function createGetCurrentUserService() {
  return function getCurrentUser(user: User): User {
    return user;
  };
}

export type GetCurrentUserService = ReturnType<typeof createGetCurrentUserService>;
