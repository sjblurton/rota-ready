import type { DbClient } from '#src/lib/db.js';

type RenameVenueArguments = { venueId: string; name: string };

export function renameVenue(db: DbClient, { venueId, name }: RenameVenueArguments) {
  return db.venue.update({ where: { id: venueId }, data: { name } });
}
