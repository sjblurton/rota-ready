import type { DbClient } from '#src/lib/db.js';

export function renameVenue(db: DbClient, venueId: string, name: string) {
  return db.venue.update({ where: { id: venueId }, data: { name } });
}
