import { localDateOf } from '@rota-ready/shared';
import type { Venue } from '#src/generated/prisma/client.js';
import type { Clock } from '#src/lib/clock.js';
import type { Db } from '#src/lib/db.js';
import { findPublishedWeeksListing, findShiftsWorked, type TeamKey } from './big-day-data.js';
import { bigDaysOf, hasDatesToLookUp, rangeToLookUp, whatWeKnowOf, type ChosenDays } from './big-days.js';

interface FindBigDaysDependencies {
  db: Db;
  clock: Clock;
}

type FindBigDaysOfStaffArguments = { venue: Venue; staffMemberIds: string[]; chosen: ChosenDays };

type FindWhatWeKnowArguments = TeamKey & { chosen: ChosenDays; timeZone: string };

async function findWhatWeKnow(db: Db, team: FindWhatWeKnowArguments) {
  const { venueId, staffMemberIds, chosen, timeZone } = team;
  if (!hasDatesToLookUp(chosen)) {
    return { listings: [], shifts: [] };
  }
  const { weeks, startingBetween } = rangeToLookUp({ chosen, timeZone });
  const [listings, shifts] = await Promise.all([
    findPublishedWeeksListing(db, { venueId, staffMemberIds, weeks }),
    findShiftsWorked(db, { venueId, staffMemberIds, startingBetween }),
  ]);
  return { listings, shifts };
}

export async function findBigDaysOfStaff(
  { db, clock }: FindBigDaysDependencies,
  { venue: { id: venueId, timeZone }, staffMemberIds, chosen }: FindBigDaysOfStaffArguments,
) {
  const { listings, shifts } = await findWhatWeKnow(db, { venueId, staffMemberIds, chosen, timeZone });
  const today = localDateOf(clock.now(), timeZone);
  return new Map(
    staffMemberIds.map((id) => {
      const dayWorked = whatWeKnowOf({
        timeZone,
        today,
        shiftStarts: shifts.filter((shift) => shift.staffMemberId === id).map(({ startsAt }) => startsAt),
        publishedWeeksListing: listings.filter((row) => row.staffMemberId === id).map(({ weekStart }) => weekStart),
      });
      return [id, bigDaysOf({ chosen, dayWorked })];
    }),
  );
}
