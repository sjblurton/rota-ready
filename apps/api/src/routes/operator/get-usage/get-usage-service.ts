import type { Clock } from '#src/lib/clock.js';
import type { Db } from '#src/lib/db.js';
import { summariseUsage } from '#src/modules/usage-records/usage-summary.js';

type CreateGetUsageServiceArguments = { db: Db; clock: Clock };

export function createGetUsageService({ db, clock }: CreateGetUsageServiceArguments) {
  return function getUsage() {
    return summariseUsage(db, clock.now(), null);
  };
}

export type GetUsageService = ReturnType<typeof createGetUsageService>;
