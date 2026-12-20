import { apiErrorCode, type UsageSummary } from '@rota-ready/shared';
import type { Clock } from '#src/lib/clock.js';
import type { Db } from '#src/lib/db.js';
import { found, refuse, type Found, type Refused } from '#src/lib/service-result.js';
import { summariseUsage } from '#src/modules/usage-records/usage-summary.js';
import { venueExists } from '#src/modules/venues/venue-data.js';

type CreateGetVenueUsageServiceArguments = { db: Db; clock: Clock };

export function createGetVenueUsageService({ db, clock }: CreateGetVenueUsageServiceArguments) {
  return async function getVenueUsage(
    venueId: string,
  ): Promise<Found<{ summary: UsageSummary }> | Refused<'not_found'>> {
    if (!(await venueExists(db, venueId))) {
      return refuse(apiErrorCode.not_found);
    }
    return found({ summary: await summariseUsage(db, clock.now(), venueId) });
  };
}

export type GetVenueUsageService = ReturnType<typeof createGetVenueUsageService>;
