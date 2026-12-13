import type { Db } from '#src/lib/db.js';
import { findVenueMembership } from './venue-data.js';

export function createVenueService({ db }: { db: Db }) {
  return {
    membershipOf(userId: string, venueId: string) {
      return findVenueMembership(db, userId, venueId);
    },
  };
}

export type VenueService = ReturnType<typeof createVenueService>;
