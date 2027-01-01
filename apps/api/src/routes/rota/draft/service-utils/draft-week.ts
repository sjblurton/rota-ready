import {
  addDays,
  BALANCE_HISTORY_WEEKS,
  localDateOf,
  minutesWorked,
  recentDays,
  timeBalanceOf,
  unavailableOfStaffMember,
  weekStartOf,
  zonedTimeToUtc,
  type StaffMemberTime,
} from '@rota-ready/shared';
import { RotaStatus, type Venue } from '#src/generated/prisma/client.js';
import type { Db } from '#src/lib/db.js';
import { findActiveDepartments } from '#src/modules/departments/department-data.js';
import {
  findComparedStaff,
  findFirstWeeksOnRota,
  findRowsOfStaffInWeeks,
  findShiftsOfStaffInWeeks,
} from '#src/modules/comparisons/comparison-data.js';
import { isCoverStillAsked } from '#src/modules/shifts/cover-request.js';
import { closesOf } from '#src/modules/until-close/until-close.js';
import { findUnavailableOfVenueInWeek, type RotaDepartment } from '#src/modules/rotas/rota-data.js';
import { findSpecialDaysFrom } from '#src/modules/special-days/special-day-data.js';
import { hoursFromMinutes } from '#src/modules/staff-members/weekly-hours.js';
import {
  findActiveRolesOfDepartment,
  findDepartmentsOfStaff,
  findFirstShiftsOfStaff,
  findLiveShiftsAround,
  findRecentPublishedWeeksOfDepartment,
  findRotasOfVenueBetween,
  findShiftNeedsOfDepartment,
  findStaffWorkingDepartment,
} from '#src/routes/rota/draft/draft-data.js';
import type { DraftTimeBalance } from './draft-fairness.js';
import { draftPrompt, DRAFT_PAST_WEEKS, type StaffMemberToDraft } from './draft-prompt.js';

export interface DraftDepartment extends RotaDepartment {
  name: string;
}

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

async function findTeamTimeBalances(
  db: Db,
  { venue, departmentId, weekStart, team }: FindTeamTimeBalancesArguments,
): Promise<Map<string, DraftTimeBalance | null>> {
  const weeks = { from: addDays(weekStart, -7 * BALANCE_HISTORY_WEEKS), to: addDays(weekStart, -7) };
  const staffMemberIds = team.map(({ id }) => id);
  const [rows, rotaRows, rotas, departmentsOf, firstWeeksOnRota, firstShifts, staff] = await Promise.all([
    findShiftsOfStaffInWeeks(db, { venueId: venue.id, staffMemberIds, weeks }),
    findRowsOfStaffInWeeks(db, { venueId: venue.id, staffMemberIds, weeks }),
    findRotasOfVenueBetween(db, { venueId: venue.id, ...weeks }),
    findDepartmentsOfStaff(db, { venueId: venue.id, staffMemberIds }),
    findFirstWeeksOnRota(db, { venueId: venue.id, staffMemberIds }),
    findFirstShiftsOfStaff(db, { venueId: venue.id, staffMemberIds }),
    findComparedStaff(db, {
      venueId: venue.id,
      ids: staffMemberIds,
      dates: { from: weeks.from, to: addDays(weekStart, 6) },
    }),
  ]);
  const shifts = rows
    .filter((shift) => !isCoverStillAsked(shift, shift.rota.status))
    .map((shift) => ({
      staffMemberId: shift.staffMemberId,
      departmentId: shift.departmentId,
      weekStart: weekStartOf(shift.startsAt, venue.timeZone),
      date: localDateOf(shift.startsAt, venue.timeZone),
      minutes: minutesWorked([shift]),
    }));
  const builtWeeks = rotas
    .filter((rota) => rota.departmentId === departmentId && rota.hasShifts)
    .map((rota) => rota.weekStart);
  const firstWeeksWorked = new Map(
    firstShifts.map(({ staffMemberId, startsAt }) => [staffMemberId, weekStartOf(startsAt, venue.timeZone)]),
  );
  const unavailableOfId = new Map(staff.map(({ id, unavailable }) => [id, unavailable]));
  const members = team.map((member): StaffMemberTime => {
    const own = shifts.filter(({ staffMemberId }) => staffMemberId === member.id);
    const firstWeeks = [firstWeeksOnRota.get(member.id), firstWeeksWorked.get(member.id)].filter(
      (week) => week !== undefined,
    );
    const theirRotas = rotas.filter((rota) => departmentsOf.get(member.id)?.has(rota.departmentId));
    const usualElsewhere = new Set(
      recentDays({ days: own, weekStart })
        .map((shift) => shift.departmentId)
        .filter((id) => id !== departmentId && departmentsOf.get(member.id)?.has(id)),
    );
    const weeksNotBuiltElsewhere = builtWeeks.filter((week) =>
      [...usualElsewhere].some(
        (id) =>
          own.some((shift) => shift.departmentId === id && shift.weekStart <= week) &&
          rotas.every((rota) => rota.departmentId !== id || rota.weekStart !== week),
      ),
    );
    const weeksOnRota = new Set(
      [...rotaRows.filter(({ staffMemberId }) => staffMemberId === member.id), ...own].map((each) => each.weekStart),
    );
    return {
      ...member,
      days: own,
      countedWeeks: builtWeeks.filter((week) => weeksOnRota.has(week)),
      draftWeeks: [
        ...theirRotas.filter(({ status }) => status === RotaStatus.draft).map((rota) => rota.weekStart),
        ...weeksNotBuiltElsewhere,
        ...firstWeeks,
      ],
      unavailable: unavailableOfId.get(member.id) ?? { dates: [], everyWeek: [] },
    };
  });
  return new Map(
    members.map((member) => {
      const balance = timeBalanceOf({ member, team: members, weekStart });
      const isAcrossDepartments = (departmentsOf.get(member.id)?.size ?? 0) > 1;
      return [member.id, balance && { ...balance, isAcrossDepartments, maximumMinutes: member.maximumMinutes }];
    }),
  );
}

type StaffToDraftArguments = { venue: Venue; department: DraftDepartment; weekStart: string };

async function staffToDraft(db: Db, { venue, department, weekStart }: StaffToDraftArguments) {
  const [staff, unavailable] = await Promise.all([
    findStaffWorkingDepartment(db, { venueId: venue.id, departmentId: department.id }),
    findUnavailableOfVenueInWeek(db, { venueId: venue.id, weekStart }),
  ]);
  const timeBalances = await findTeamTimeBalances(db, {
    venue,
    departmentId: department.id,
    weekStart,
    team: staff.map(({ id, usualRole, targetMinutes, maximumMinutes }) => ({
      id,
      usualRole: usualRole.name,
      targetMinutes,
      maximumMinutes,
    })),
  });
  return staff.map(({ id, name, roles, usualRole, targetMinutes, maximumMinutes, note }): StaffMemberToDraft => ({
    id,
    name,
    roles: roles.map(({ role }) => role.name),
    usualRole: usualRole.name,
    targetHours: hoursFromMinutes(targetMinutes),
    maximumHours: hoursFromMinutes(maximumMinutes),
    note,
    unavailable: unavailableOfStaffMember(id, unavailable),
    timeBalance: timeBalances.get(id) ?? null,
  }));
}

type PromptForWeekArguments = {
  venue: Venue;
  department: DraftDepartment;
  weekStart: string;
  instructions: string | null;
};

export async function promptForWeek(db: Db, { venue, department, weekStart, instructions }: PromptForWeekArguments) {
  const [departments, staff, roles, shiftNeeds, departmentClose, specialDays, pastWeeks] = await Promise.all([
    findActiveDepartments(db, venue.id),
    staffToDraft(db, { venue, department, weekStart }),
    findActiveRolesOfDepartment(db, department.id),
    findShiftNeedsOfDepartment(db, department),
    closesOf(db, venue, department.id),
    findSpecialDaysFrom(db, venue, weekStart),
    findRecentPublishedWeeksOfDepartment(db, {
      departmentId: department.id,
      before: weekStart,
      take: DRAFT_PAST_WEEKS,
    }),
  ]);
  const shifts = await findLiveShiftsAround(db, {
    departmentId: department.id,
    staffMemberIds: staff.map(({ id }) => id),
    from: startOfDay({ localDate: addDays(weekStart, -1), timeZone: venue.timeZone }),
    to: startOfDay({ localDate: addDays(weekStart, 8), timeZone: venue.timeZone }),
  });
  const prompt = draftPrompt({
    venue,
    department: departments.length === 1 ? { ...department, name: venue.name } : department,
    weekStart,
    roles,
    shiftNeeds,
    departmentClose,
    specialDays,
    staff,
    shifts,
    pastWeeks,
    instructions,
  });
  return { ...prompt, shiftNeeds };
}

type StartOfDayArguments = { localDate: string; timeZone: string };

function startOfDay({ localDate, timeZone }: StartOfDayArguments) {
  return zonedTimeToUtc({ localDate, time: '00:00', timeZone });
}
