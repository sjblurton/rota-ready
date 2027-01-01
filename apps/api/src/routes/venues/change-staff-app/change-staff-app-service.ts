import { appLettersFor, appNameFor, type ChangeStaffAppRequest } from '@rota-ready/shared';
import type { Venue } from '#src/generated/prisma/client.js';
import type { Db } from '#src/lib/db.js';
import { saveStaffApp } from './change-staff-app-data.js';

type OwnChoiceArguments = { chosen: string | undefined; fromVenueName: string };

function ownChoice({ chosen, fromVenueName }: OwnChoiceArguments) {
  if (chosen === undefined) {
    return chosen;
  }
  return chosen === '' || chosen === fromVenueName ? null : chosen;
}

export function createChangeStaffAppService({ db }: { db: Db }) {
  return function changeStaffApp(venue: Venue, { name, letters }: ChangeStaffAppRequest) {
    return saveStaffApp(db, {
      venueId: venue.id,
      appName: ownChoice({ chosen: name, fromVenueName: appNameFor(venue.name) }),
      appLetters: ownChoice({ chosen: letters, fromVenueName: appLettersFor(venue.name) }),
    });
  };
}

export type ChangeStaffAppService = ReturnType<typeof createChangeStaffAppService>;
