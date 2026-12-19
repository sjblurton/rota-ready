import type { DbClient } from '#src/lib/db.js';

type RenameVenueArgs = { venueId: string; name: string };

export function renameVenue(db: DbClient, { venueId, name }: RenameVenueArgs) {
  return db.venue.update({ where: { id: venueId }, data: { name } });
}
