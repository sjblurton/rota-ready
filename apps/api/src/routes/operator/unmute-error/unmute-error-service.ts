import { apiErrorCode } from '@rota-ready/shared';
import type { ErrorGroup } from '#src/generated/prisma/client.js';
import type { Db } from '#src/lib/db.js';
import { refuse, type Refused } from '#src/lib/service-result.js';
import { clearErrorGroupMutedAt, findErrorGroup } from './unmute-error-data.js';

export function createUnmuteErrorService({ db }: { db: Db }) {
  return async function unmuteError(groupId: string): Promise<Refused<'not_found'> | { ok: true; group: ErrorGroup }> {
    const group = await findErrorGroup(db, groupId);
    if (!group) {
      return refuse(apiErrorCode.not_found);
    }
    return { ok: true, group: await clearErrorGroupMutedAt(db, groupId) };
  };
}

export type UnmuteErrorService = ReturnType<typeof createUnmuteErrorService>;
