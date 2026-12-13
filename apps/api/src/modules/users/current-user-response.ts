import { currentUserSchema } from '@rota-ready/shared';
import type { User } from '#src/generated/prisma/client.js';

export function toCurrentUser({ id, email }: User) {
  return currentUserSchema.parse({ id, email });
}
