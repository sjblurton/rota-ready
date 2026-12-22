import { apiErrorCode, memberRole, type MemberRole, localDateOf, type DaysWorked } from '@rota-ready/shared';
import type { Venue } from '#src/generated/prisma/client.js';
import type { Clock } from '#src/lib/clock.js';
import type { Db } from '#src/lib/db.js';
import { refuse, type Refused } from '#src/lib/service-result.js';
import type { BankHolidayService } from '#src/modules/bank-holidays/bank-holiday-service.js';
import { findStartsOfShiftsLastToldTo } from '#src/modules/shift-notifications/shift-notification-data.js';
import { findActiveStaffMember, findStaffMemberEditableBy, findPublishedWeeksListing } from './get-days-worked-data.js';
import {
  chooseDays,
  daysWorkedOf,
  rangeToLookUp,
  whatWeKnowOf,
} from '#src/routes/staff-members/get-days-worked/service-utils/days-worked.js';

interface GetDaysWorkedServiceDependencies {
  db: Db;
  clock: Clock;
  bankHolidays: BankHolidayService;
}

type GetDaysWorkedArguments = {
  staffMemberId: string;
  weekStart: string;
  asked: { role: MemberRole; userId: string };
};

export function createGetDaysWorkedService({ db, clock, bankHolidays }: GetDaysWorkedServiceDependencies) {
  return async function getDaysWorked(
    venue: Venue,
    { staffMemberId, weekStart, asked }: GetDaysWorkedArguments,
  ): Promise<Refused<'not_found'> | { ok: true; daysWorked: DaysWorked }> {
    const key = { id: staffMemberId, venueId: venue.id };
    const staffMember =
      asked.role === memberRole.owner
        ? await findActiveStaffMember(db, key)
        : await findStaffMemberEditableBy(db, { key, userId: asked.userId });
    if (!staffMember) {
      return refuse(apiErrorCode.not_found);
    }
    const chosen = chooseDays({ weekStart, bankHolidays: await bankHolidays.allOf(venue) });
    const { weeks, startingBetween } = rangeToLookUp({ chosen, timeZone: venue.timeZone });
    const [publishedWeeksListing, shiftStarts] = await Promise.all([
      findPublishedWeeksListing(db, { key, weeks }),
      findStartsOfShiftsLastToldTo(db, { staffMemberId: key.id, venueId: key.venueId, startingBetween }),
    ]);
    const dayWorked = whatWeKnowOf({
      timeZone: venue.timeZone,
      today: localDateOf(clock.now(), venue.timeZone),
      shiftStarts,
      publishedWeeksListing,
    });
    return { ok: true, daysWorked: daysWorkedOf({ chosen, dayWorked }) };
  };
}

export type GetDaysWorkedService = ReturnType<typeof createGetDaysWorkedService>;
