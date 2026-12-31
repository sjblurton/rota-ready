import { addDays, unavailableOfStaffMember, zonedTimeToUtc } from '@rota-ready/shared';
import type { Venue } from '#src/generated/prisma/client.js';
import type { Db } from '#src/lib/db.js';
import { findActiveDepartments } from '#src/modules/departments/department-data.js';
import { findTeamTimeBalances } from '#src/modules/fairness/team-time-balances.js';
import { closesOf } from '#src/modules/until-close/until-close.js';
import { findUnavailableOfVenueInWeek, type RotaDepartment } from '#src/modules/rotas/rota-data.js';
import { findSpecialDaysFrom } from '#src/modules/special-days/special-day-data.js';
import { hoursFromMinutes } from '#src/modules/staff-members/weekly-hours.js';
import {
  findActiveRolesOfDepartment,
  findLiveShiftsAround,
  findRecentPublishedWeeksOfDepartment,
  findShiftNeedsOfDepartment,
  findStaffWorkingDepartment,
} from '#src/routes/rota/draft/draft-data.js';
import { draftPrompt, DRAFT_PAST_WEEKS, type StaffMemberToDraft } from './draft-prompt.js';

export interface DraftDepartment extends RotaDepartment {
  name: string;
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
