import type { DbClient } from '#src/lib/db.js';

type SaveStaffAppArguments = { venueId: string; appName: string | null; appLetters: string | null };

export function saveStaffApp(db: DbClient, { venueId, appName, appLetters }: SaveStaffAppArguments) {
  return db.venue.update({ where: { id: venueId }, data: { appName, appLetters } });
}
