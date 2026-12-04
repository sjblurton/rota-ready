import { apiErrorCode, type CreateVenueRequest, type UpdateVenueRequest } from '@rota-ready/shared';
import type { Venue } from '#src/generated/prisma/client.js';
import type { Clock } from '#src/lib/clock.js';
import { t } from '#src/i18n/i18n.js';
import type { Db } from '#src/lib/db.js';
import { refuse, type Refused } from '#src/lib/service-result.js';
import { moveUntilCloseShiftsToClose } from '#src/features/rota/shift-service.js';
import { lockUserUntilCommit } from '#src/features/users/user-data.js';
import {
  createVenueOwnedBy,
  findVenueMembership,
  findVenuesOfUser,
  isMemberOfAVenue,
  lockVenueUntilCommit,
  updateVenue,
} from './venue-data.js';

export function createVenueService({ db, clock }: { db: Db; clock: Clock }) {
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

    update(venueId: string, changes: UpdateVenueRequest) {
      return db.$transaction(async (tx) => {
        await lockVenueUntilCommit(tx, venueId);
        const venue = await updateVenue(tx, venueId, changes);
        if (changes.closeDownMinutes !== undefined) {
          await moveUntilCloseShiftsToClose(tx, venueId, clock.now());
        }
        return venue;
      });
    },

    membershipOf(userId: string, venueId: string) {
      return findVenueMembership(db, userId, venueId);
    },
  };
}

export type VenueService = ReturnType<typeof createVenueService>;
