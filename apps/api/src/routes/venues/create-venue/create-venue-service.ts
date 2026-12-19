import { apiErrorCode, type CreateVenueRequest } from '@rota-ready/shared';
import type { Venue } from '#src/generated/prisma/client.js';
import { t } from '#src/i18n/i18n.js';
import type { Db } from '#src/lib/db.js';
import { refuse, type Refused } from '#src/lib/service-result.js';
import { lockUserUntilCommit } from '#src/modules/users/user-data.js';
import { createVenueOwnedBy, isMemberOfAVenue } from './create-venue-data.js';

export function createCreateVenueService({ db }: { db: Db }) {
  return function createVenue(
    userId: string,
    details: CreateVenueRequest,
  ): Promise<{ ok: true; venue: Venue } | Refused<'venue_already_exists'>> {
    return db.$transaction(async (tx) => {
      await lockUserUntilCommit(tx, userId);
      if (await isMemberOfAVenue(tx, userId)) {
        return refuse(apiErrorCode.venue_already_exists);
      }
      return {
        ok: true,
        venue: await createVenueOwnedBy(tx, { userId, details, firstDepartmentName: t('departments.first') }),
      };
    });
  };
}

export type CreateVenueService = ReturnType<typeof createCreateVenueService>;
