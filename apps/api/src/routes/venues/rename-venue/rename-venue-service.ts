import type { RenameVenueRequest } from '@rota-ready/shared';
import type { Db } from '#src/lib/db.js';
import { renameVenue } from './rename-venue-data.js';

export function createRenameVenueService({ db }: { db: Db }) {
  return function renameVenueTo(venueId: string, { name }: RenameVenueRequest) {
    return renameVenue(db, { venueId, name });
  };
}

export type RenameVenueService = ReturnType<typeof createRenameVenueService>;
