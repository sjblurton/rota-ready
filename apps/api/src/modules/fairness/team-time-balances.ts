import {
  addDays,
  BALANCE_HISTORY_WEEKS,
  localDateOf,
  minutesWorked,
  timeBalanceOf,
  weekStartOf,
  type StaffMemberTime,
  type TimeBalance,
} from '@rota-ready/shared';
import { RotaStatus, type Venue } from '#src/generated/prisma/client.js';
import type { DbClient } from '#src/lib/db.js';
import {
  findComparedStaff,
  findFirstWeeksOnRota,
  findShiftsOfStaffInWeeks,
} from '#src/modules/comparisons/comparison-data.js';
import { isCoverStillAsked } from '#src/modules/shifts/cover-request.js';

interface StaffMemberToBalance {
  id: string;
  usualRole: string;
  targetMinutes: number | null;
  maximumMinutes: number | null;
}

type FindTeamTimeBalancesArguments = {
  venue: Venue;
  departmentId: string;
  weekStart: string;
  team: StaffMemberToBalance[];
};

export async function findTeamTimeBalances(
  db: DbClient,
  { venue, departmentId, weekStart, team }: FindTeamTimeBalancesArguments,
): Promise<Map<string, TimeBalance | null>> {
  const weeks = { from: addDays(weekStart, -7 * BALANCE_HISTORY_WEEKS), to: addDays(weekStart, -7) };
  const staffMemberIds = team.map(({ id }) => id);
  const [rows, firstWeeksOnRota, staff] = await Promise.all([
    findShiftsOfStaffInWeeks(db, { venueId: venue.id, staffMemberIds, weeks }),
    findFirstWeeksOnRota(db, { venueId: venue.id, staffMemberIds }),
    findComparedStaff(db, {
      venueId: venue.id,
      ids: staffMemberIds,
      dates: { from: weeks.from, to: addDays(weekStart, 6) },
    }),
  ]);
  const shifts = rows.filter((shift) => !isCoverStillAsked(shift, shift.rota.status));
  const departmentShifts = shifts.filter((shift) => shift.departmentId === departmentId);
  const weekOf = ({ startsAt }: { startsAt: Date }) => weekStartOf(startsAt, venue.timeZone);
  const builtWeeks = [...new Set(departmentShifts.map(weekOf))];
  const draftWeeks = departmentShifts.filter(({ rota }) => rota.status === RotaStatus.draft).map(weekOf);
  const unavailableOfId = new Map(staff.map(({ id, unavailable }) => [id, unavailable]));
  const members = team.map((member): StaffMemberTime => {
    const firstWeek = firstWeeksOnRota.get(member.id);
    return {
      ...member,
      days: shifts
        .filter(({ staffMemberId }) => staffMemberId === member.id)
        .map((shift) => ({ date: localDateOf(shift.startsAt, venue.timeZone), minutes: minutesWorked([shift]) })),
      countedWeeks: builtWeeks.filter((week) => firstWeek !== undefined && week >= firstWeek),
      draftWeeks,
      unavailable: unavailableOfId.get(member.id) ?? { dates: [], everyWeek: [] },
    };
  });
  return new Map(members.map((member) => [member.id, timeBalanceOf({ member, team: members, weekStart })]));
}
