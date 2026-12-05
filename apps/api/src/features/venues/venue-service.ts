import { apiErrorCode, type CreateVenueRequest, type UpdateVenueRequest } from '@rota-ready/shared';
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
  findVenueWithCloseDown,
  renameVenue,
  type VenueWithCloseDown,
} from './venue-data.js';
import { findFirstActiveDepartment, updateDepartment } from '#src/features/departments/department-data.js';

export function createVenueService({ db, clock }: { db: Db; clock: Clock }) {
  return {
    create(
      userId: string,
      details: CreateVenueRequest,
    ): Promise<{ ok: true; venue: VenueWithCloseDown } | Refused<'venue_already_exists'>> {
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

    update(venueId: string, { name, closeDownMinutes }: UpdateVenueRequest) {
      return db.$transaction(async (tx) => {
        await lockVenueUntilCommit(tx, venueId);
        if (closeDownMinutes !== undefined) {
          const first = await findFirstActiveDepartment(tx, venueId);
          await updateDepartment(tx, first.id, { closeDownMinutes });
          await moveUntilCloseShiftsToClose(tx, venueId, clock.now());
        }
        if (name !== undefined) await renameVenue(tx, venueId, name);
        return findVenueWithCloseDown(tx, venueId);
      });
    },

    membershipOf(userId: string, venueId: string) {
      return findVenueMembership(db, userId, venueId);
    },
  };
}

export type VenueService = ReturnType<typeof createVenueService>;
