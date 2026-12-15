import type { Clock } from '#src/lib/clock.js';
import type { Db } from '#src/lib/db.js';
import { summariseUsage } from '#src/modules/usage-records/usage-summary.js';

export function createGetUsageService({ db, clock }: { db: Db; clock: Clock }) {
  return function getUsage() {
    return summariseUsage(db, clock.now(), null);
  };
}

export type GetUsageService = ReturnType<typeof createGetUsageService>;
