import type { DbClient } from '#src/lib/db.js';

type SaveStaffAppArguments = {
  venueId: string;
  appName: string | null | undefined;
  appLetters: string | null | undefined;
};

export function saveStaffApp(db: DbClient, { venueId, appName, appLetters }: SaveStaffAppArguments) {
  const data = { ...(appName !== undefined && { appName }), ...(appLetters !== undefined && { appLetters }) };
  return db.venue.update({ where: { id: venueId }, data });
}
