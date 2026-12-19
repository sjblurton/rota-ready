import type { Db } from '#src/lib/db.js';
import { findVenueMembership } from './venue-data.js';

type MembershipOfArgs = { userId: string; venueId: string };

export function createVenueService({ db }: { db: Db }) {
  return {
    membershipOf({ userId, venueId }: MembershipOfArgs) {
      return findVenueMembership(db, { userId, venueId });
    },
  };
}

export type VenueService = ReturnType<typeof createVenueService>;
