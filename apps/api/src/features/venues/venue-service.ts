import { apiErrorCode, type CreateVenueRequest, type RenameVenueRequest } from '@rota-ready/shared';
import type { Venue } from '#src/generated/prisma/client.js';
import { t } from '#src/i18n/i18n.js';
import type { Db } from '#src/lib/db.js';
import { refuse, type Refused } from '#src/lib/service-result.js';
import { lockUserUntilCommit } from '#src/features/users/user-data.js';
import {
  createVenueOwnedBy,
  findVenueMembership,
  findVenuesOfUser,
  isMemberOfAVenue,
  renameVenue,
} from './venue-data.js';

export function createVenueService({ db }: { db: Db }) {
  return {
    create(
      userId: string,
      details: CreateVenueRequest,
    ): Promise<{ ok: true; venue: Venue } | Refused<'venue_already_exists'>> {
      return db.$transaction(async (tx) => {
        await lockUserUntilCommit(tx, userId);
        if (await isMemberOfAVenue(tx, userId)) {
          return refuse(apiErrorCode.venue_already_exists);
        }
        return { ok: true, venue: await createVenueOwnedBy(tx, userId, details, t('departments.first')) };
      });
    },

    listFor(userId: string) {
      return findVenuesOfUser(db, userId);
    },

    rename(venueId: string, { name }: RenameVenueRequest) {
      return renameVenue(db, venueId, name);
    },

    membershipOf(userId: string, venueId: string) {
      return findVenueMembership(db, userId, venueId);
    },
  };
}

export type VenueService = ReturnType<typeof createVenueService>;
