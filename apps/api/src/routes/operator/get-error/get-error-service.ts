import { apiErrorCode } from '@rota-ready/shared';
import type { ErrorGroup, ErrorOccurrence } from '#src/generated/prisma/client.js';
import type { Db } from '#src/lib/db.js';
import { refuse, type Refused } from '#src/lib/service-result.js';
import { findErrorGroup, findLatestOccurrences } from './get-error-data.js';

export function createGetErrorService({ db }: { db: Db }) {
  return async function getError(
    groupId: string,
  ): Promise<Refused<'not_found'> | { ok: true; group: ErrorGroup; occurrences: ErrorOccurrence[] }> {
    const group = await findErrorGroup(db, groupId);
    if (!group) {
      return refuse(apiErrorCode.not_found);
    }
    return { ok: true, group, occurrences: await findLatestOccurrences(db, groupId) };
  };
}

export type GetErrorService = ReturnType<typeof createGetErrorService>;
