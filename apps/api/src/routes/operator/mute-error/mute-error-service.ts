import { apiErrorCode } from '@rota-ready/shared';
import type { ErrorGroup } from '#src/generated/prisma/client.js';
import type { Clock } from '#src/lib/clock.js';
import type { Db } from '#src/lib/db.js';
import { refuse, type Refused } from '#src/lib/service-result.js';
import { findErrorGroup, setErrorGroupMutedAt } from './mute-error-data.js';

type CreateMuteErrorServiceArguments = { db: Db; clock: Clock };

export function createMuteErrorService({ db, clock }: CreateMuteErrorServiceArguments) {
  return async function muteError(groupId: string): Promise<Refused<'not_found'> | { ok: true; group: ErrorGroup }> {
    const group = await findErrorGroup(db, groupId);
    if (!group) {
      return refuse(apiErrorCode.not_found);
    }
    if (group.mutedAt) {
      return { ok: true, group };
    }
    return { ok: true, group: await setErrorGroupMutedAt(db, { groupId, mutedAt: clock.now() }) };
  };
}

export type MuteErrorService = ReturnType<typeof createMuteErrorService>;
