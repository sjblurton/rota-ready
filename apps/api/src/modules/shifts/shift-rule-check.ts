import {
  addDays,
  brokenShiftRules,
  unavailableOfStaffMember,
  zonedTimeToUtc,
  type ShiftRuleInput,
  type ShiftSkip,
} from '@rota-ready/shared';
import type { Venue } from '#src/generated/prisma/client.js';
import type { DbClient } from '#src/lib/db.js';
import { findUnavailableOfVenueInWeek } from '#src/modules/rotas/rota-data.js';
import { findLiveShiftsOfStaffBetween } from '#src/modules/shifts/shift-data.js';
import { closesOf } from '#src/modules/until-close/until-close.js';

const REST_LOOKAROUND_DAYS = 2;
const DAYS_IN_WEEK = 7;

type FindShiftRuleCheckArguments = {
  venue: Pick<Venue, 'id' | 'timeZone' | 'bankHolidayArea'>;
  departmentId: string;
  weekStart: string;
  staffMemberIds: string[];
};

type StaffMemberToCheck = { id: string; maximumMinutes: number | null; canWorkRole: boolean };

export async function findShiftRuleCheck(
  db: DbClient,
  { venue, departmentId, weekStart, staffMemberIds }: FindShiftRuleCheckArguments,
) {
  const startOfDay = (localDate: string) => zonedTimeToUtc({ localDate, time: '00:00', timeZone: venue.timeZone });
  const unavailable = await findUnavailableOfVenueInWeek(db, { venueId: venue.id, weekStart });
  const shifts = await findLiveShiftsOfStaffBetween(db, {
    staffMemberIds,
    from: startOfDay(addDays(weekStart, -REST_LOOKAROUND_DAYS)),
    to: startOfDay(addDays(weekStart, DAYS_IN_WEEK + REST_LOOKAROUND_DAYS)),
  });
  const departmentClose = await closesOf(db, venue, departmentId);

  function brokenRulesOf(
    { id, maximumMinutes, canWorkRole }: StaffMemberToCheck,
    shift: ShiftRuleInput['shift'],
  ): ShiftSkip[] {
    return brokenShiftRules({
      shift,
      timeZone: venue.timeZone,
      departmentClose,
      staffMember: { maximumMinutes, canWorkRole, unavailable: unavailableOfStaffMember(id, unavailable) },
      otherShifts: shifts
        .filter(({ staffMemberId }) => staffMemberId === id)
        .map(({ startsAt, endsAt, department }) => ({ startsAt, endsAt, department: department.name })),
    });
  }

  return { shifts, departmentClose, brokenRulesOf };
}
