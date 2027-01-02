import {
  addDays,
  BALANCE_HISTORY_WEEKS,
  usualDaysWorked,
  ordinaryWeeksOf,
  workDaysOf,
  type WorkDays,
  bigDayKind,
  closedDayOn,
  dayWorkedState,
  fairSharesOf,
  localDateOf,
  minutesWorked,
  recentDays,
  timeBalanceOf,
  unavailableOfStaffMember,
  weekStartOf,
  zonedTimeToUtc,
  memberRole,
  type FairShare,
  type DepartmentClose,
  rotaStatus,
} from '@rota-ready/shared';
import type { Venue } from '#src/generated/prisma/client.js';
import type { Db } from '#src/lib/db.js';
import type { Clock } from '#src/lib/clock.js';
import type { BankHolidayService } from '#src/modules/bank-holidays/bank-holiday-service.js';
import { chooseDays } from '#src/modules/big-days/big-days.js';
import { findBigDaysOfStaff } from '#src/modules/big-days/find-big-days.js';
import { seesEveryDepartment, type Asked } from '#src/modules/department-access/sees-every-department.js';
import { findDatesWorked } from '#src/modules/draft/draft-worked-dates.js';
import { findActiveDepartments } from '#src/modules/departments/department-data.js';
import {
  findComparedStaff,
  findRowsOfStaffInWeeks,
  findShiftsOfStaffInWeeks,
} from '#src/modules/comparisons/comparison-data.js';
import { isLate } from '#src/modules/comparisons/comparison-of.js';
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
import type { BigDayTurn, DraftTimeBalance } from './draft-fairness.js';
import { draftPrompt, DRAFT_PAST_WEEKS, type ShiftToDraftAround, type StaffMemberToDraft } from './draft-prompt.js';

export interface DraftDepartment extends RotaDepartment {
  name: string;
}

interface StaffMemberToBalance {
  id: string;
  usualRole: string;
  roles: string[];
  targetMinutes: number | null;
  maximumMinutes: number | null;
}

type FindTeamFairnessArguments = {
  venue: Venue;
  departmentId: string;
  weekStart: string;
  team: StaffMemberToBalance[];
};

type ClosesByDepartmentArguments = { venue: Venue; departmentIds: string[] };

async function closesByDepartment(db: Db, { venue, departmentIds }: ClosesByDepartmentArguments) {
  const closeOf = async (id: string) => [id, await closesOf(db, venue, id)] as const;
  return new Map(await Promise.all([...new Set(departmentIds)].map(closeOf)));
}

interface Fairness {
  timeBalance: DraftTimeBalance | null;
  fairShares: FairShare[];
  workDays: WorkDays;
}

async function findTeamFairness(
  db: Db,
  { venue, departmentId, weekStart, team }: FindTeamFairnessArguments,
): Promise<Map<string, Fairness>> {
  const weeks = { from: addDays(weekStart, -7 * BALANCE_HISTORY_WEEKS), to: addDays(weekStart, -7) };
  const staffMemberIds = team.map(({ id }) => id);
  const fromThisWeek = { from: weekStart, to: addDays(weekStart, 7) };
  const [rows, rotaRows, rotas, departmentsOf, firstShifts, staff, datesFromThisWeek] = await Promise.all([
    findShiftsOfStaffInWeeks(db, { venueId: venue.id, staffMemberIds, weeks }),
    findRowsOfStaffInWeeks(db, { venueId: venue.id, staffMemberIds, weeks }),
    findRotasOfVenueBetween(db, { venueId: venue.id, ...weeks }),
    findDepartmentsOfStaff(db, { venueId: venue.id, staffMemberIds }),
    findFirstShiftsOfStaff(db, { venueId: venue.id, staffMemberIds }),
    findComparedStaff(db, {
      venueId: venue.id,
      ids: staffMemberIds,
      dates: { from: weeks.from, to: addDays(weekStart, 6) },
    }),
    findDatesWorked(db, { venue, staffMemberIds, weeks: fromThisWeek }),
  ]);
  const closes = await closesByDepartment(db, { venue, departmentIds: rows.map((shift) => shift.departmentId) });
  const shifts = rows
    .filter((shift) => !isCoverStillAsked(shift, shift.rota.status))
    .map((shift) => ({
      staffMemberId: shift.staffMemberId,
      departmentId: shift.departmentId,
      weekStart: weekStartOf(shift.startsAt, venue.timeZone),
      date: localDateOf(shift.startsAt, venue.timeZone),
      minutes: minutesWorked([shift]),
      isLate: isLate(shift, closes.get(shift.departmentId)),
    }));
  const builtWeeks = rotas
    .filter((rota) => rota.departmentId === departmentId && rota.hasShifts)
    .map((rota) => rota.weekStart);
  const firstWeeksWorked = new Map(
    firstShifts.map(({ staffMemberId, startsAt }) => [staffMemberId, weekStartOf(startsAt, venue.timeZone)]),
  );
  const unavailableOfId = new Map(staff.map(({ id, unavailable }) => [id, unavailable]));
  const members = team.map((member) => {
    const own = shifts.filter(({ staffMemberId }) => staffMemberId === member.id);
    const firstWeek = firstWeeksWorked.get(member.id);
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
      countedWeeks: builtWeeks.filter((week) => weeksOnRota.has(week) && firstWeek !== undefined && week >= firstWeek),
      draftWeeks: [
        ...theirRotas.filter(({ status }) => status === rotaStatus.draft).map((rota) => rota.weekStart),
        ...weeksNotBuiltElsewhere,
        ...(firstWeek ? [firstWeek] : []),
      ],
      unavailable: unavailableOfId.get(member.id) ?? { dates: [], everyWeek: [] },
    };
  });
  const departmentClose = await closesOf(db, venue, departmentId);
  const fairShares = fairSharesOf({ team: members, weekStart, departmentClose });
  return new Map(
    members.map((member) => {
      const balance = timeBalanceOf({ member, team: members, weekStart });
      const isAcrossDepartments = (departmentsOf.get(member.id)?.size ?? 0) > 1;
      const timeBalance = balance && { ...balance, isAcrossDepartments, maximumMinutes: member.maximumMinutes };
      const dates = [...member.days.map(({ date }) => date), ...(datesFromThisWeek.get(member.id) ?? [])];
      const usualDays = usualDaysWorked({ member, weekStart });
      const workDays = workDaysOf({ dates, weekStart, usualDays, ordinaryWeeks: ordinaryWeeksOf(member) });
      return [member.id, { timeBalance, fairShares: fairShares.get(member.id) ?? [], workDays }];
    }),
  );
}

const BIG_DAY_NAMES = {
  [bigDayKind.christmas_eve]: 'Christmas Eve',
  [bigDayKind.new_years_eve]: "New Year's Eve",
  [bigDayKind.bank_holiday]: 'Bank Holiday',
};

interface DraftWeekDependencies {
  db: Db;
  clock: Clock;
  bankHolidays: BankHolidayService;
}

type FindBigDayTurnsArguments = {
  venue: Venue;
  weekStart: string;
  departmentClose: DepartmentClose;
  staffMemberIds: string[];
  asked: Asked;
};

async function findBigDayTurns(
  { db, clock, bankHolidays }: DraftWeekDependencies,
  { venue, weekStart, departmentClose, staffMemberIds, asked }: FindBigDayTurnsArguments,
): Promise<Map<string, BigDayTurn[]>> {
  if (!(await seesEveryDepartment(db, venue.id, asked))) {
    return new Map();
  }
  const { bigDays } = chooseDays({ weekStart, bankHolidays: await bankHolidays.allOf(venue) });
  const openInThisWeek = bigDays.filter(({ date, inThisWeek }) => inThisWeek && !closedDayOn(date, departmentClose));
  const ofStaff = await findBigDaysOfStaff(
    { db, clock },
    { venue, staffMemberIds, chosen: { bigDays: openInThisWeek } },
  );
  return new Map(
    [...ofStaff].map(([id, theirs]) => [
      id,
      theirs
        .filter(({ lastTime }) => lastTime.state === dayWorkedState.worked)
        .map(({ kind, title, date, lastTime }) => ({
          name: title ?? BIG_DAY_NAMES[kind],
          date,
          lastDate: lastTime.date,
        })),
    ]),
  );
}

type StaffToDraftArguments = {
  venue: Venue;
  department: DraftDepartment;
  weekStart: string;
  departmentClose: DepartmentClose;
  asked: Asked;
};

async function staffToDraft(
  { db, clock, bankHolidays }: DraftWeekDependencies,
  { venue, department, weekStart, departmentClose, asked }: StaffToDraftArguments,
) {
  const [staff, unavailable] = await Promise.all([
    findStaffWorkingDepartment(db, { venueId: venue.id, departmentId: department.id }),
    findUnavailableOfVenueInWeek(db, { venueId: venue.id, weekStart }),
  ]);
  const fairness = await findTeamFairness(db, {
    venue,
    departmentId: department.id,
    weekStart,
    team: staff.map(({ id, roles, usualRole, targetMinutes, maximumMinutes }) => ({
      id,
      roles: roles.map(({ role }) => role.name),
      usualRole: usualRole.name,
      targetMinutes,
      maximumMinutes,
    })),
  });
  const bigDayTurns = await findBigDayTurns(
    { db, clock, bankHolidays },
    { venue, weekStart, departmentClose, staffMemberIds: staff.map(({ id }) => id), asked },
  );
  return staff.map(({ id, name, roles, usualRole, targetMinutes, maximumMinutes, note }): StaffMemberToDraft => ({
    id,
    name,
    roles: roles.map(({ role }) => role.name),
    usualRole: usualRole.name,
    targetHours: hoursFromMinutes(targetMinutes),
    maximumHours: hoursFromMinutes(maximumMinutes),
    note: asked.role === memberRole.manager ? null : note,
    unavailable: unavailableOfStaffMember(id, unavailable),
    timeBalance: fairness.get(id)?.timeBalance ?? null,
    fairShares: fairness.get(id)?.fairShares ?? [],
    workDays: fairness.get(id)?.workDays ?? null,
    bigDayTurns: bigDayTurns.get(id) ?? [],
  }));
}

type PromptForWeekArguments = {
  venue: Venue;
  department: DraftDepartment;
  weekStart: string;
  instructions: string | null;
  asked: Asked;
};

export async function promptForWeek(
  { db, clock, bankHolidays }: DraftWeekDependencies,
  { venue, department, weekStart, instructions, asked }: PromptForWeekArguments,
) {
  const departmentClose = await closesOf(db, venue, department.id);
  const [departments, staff, roles, shiftNeeds, specialDays, pastWeeks] = await Promise.all([
    findActiveDepartments(db, venue.id),
    staffToDraft({ db, clock, bankHolidays }, { venue, department, weekStart, departmentClose, asked }),
    findActiveRolesOfDepartment(db, department.id),
    findShiftNeedsOfDepartment(db, department),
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
    shifts: asked.role === memberRole.manager ? withoutOtherDepartmentsRoles(shifts, department.id) : shifts,
    pastWeeks,
    instructions,
  });
  return { ...prompt, shiftNeeds };
}

function withoutOtherDepartmentsRoles(shifts: ShiftToDraftAround[], departmentId: string) {
  return shifts.map((shift) => (shift.departmentId === departmentId ? shift : { ...shift, role: null }));
}

type StartOfDayArguments = { localDate: string; timeZone: string };

function startOfDay({ localDate, timeZone }: StartOfDayArguments) {
  return zonedTimeToUtc({ localDate, time: '00:00', timeZone });
}
