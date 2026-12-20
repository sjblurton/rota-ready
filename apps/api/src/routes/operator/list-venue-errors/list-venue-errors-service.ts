import { apiErrorCode, type ErrorGroup } from '@rota-ready/shared';
import type { Db } from '#src/lib/db.js';
import { found, refuse, type Found, type Refused } from '#src/lib/service-result.js';
import { toErrorGroup } from '#src/modules/error-records/error-group-response.js';
import { venueExists } from '#src/modules/venues/venue-data.js';
import { findRecentErrorGroupsInVenue } from './list-venue-errors-data.js';

export function createListVenueErrorsService({ db }: { db: Db }) {
  return async function listVenueErrors(
    venueId: string,
  ): Promise<Found<{ groups: ErrorGroup[] }> | Refused<'not_found'>> {
    if (!(await venueExists(db, venueId))) {
      return refuse(apiErrorCode.not_found);
    }
    const groups = await findRecentErrorGroupsInVenue(db, venueId);
    return found({ groups: groups.map(toErrorGroup) });
  };
}

export type ListVenueErrorsService = ReturnType<typeof createListVenueErrorsService>;
