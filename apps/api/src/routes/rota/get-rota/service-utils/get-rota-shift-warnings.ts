import {
  addDays,
  dailyRestBreaches,
  maximumHoursBreach,
  minutesWorked,
  otherShiftComes,
  restRule,
  unavailableClashesOf,
  unavailableOfStaffMember,
  weeklyRestBreach,
  zonedTimeToUtc,
  type DailyRestBreach,
  type MaximumHoursWarning,
  type StaffMemberWeekHours,
  type UnavailableWarning,
  type WeekUnavailable,
} from '@rota-ready/shared';
import type { Rota, Shift, Venue } from '#src/generated/prisma/client.js';
import type { DbClient } from '#src/lib/db.js';
import { findStaffMembers, findUnavailableOfVenueInWeek } from '#src/modules/rotas/rota-data.js';
import {
  findLiveShiftsOfStaffBetween,
  findLiveShiftsOfStaffInWeek,
  type ShiftWithDepartment,
} from '#src/modules/shifts/shift-data.js';

const NEIGHBOURING_DAYS = 2;

export type RestWarning =
  | {
      rule: typeof restRule.daily_rest;
      shiftId: string;
      restMinutes: number;
      otherShiftComes: keyof typeof otherShiftComes;
      otherShift: ShiftWithDepartment;
    }
  | { rule: typeof restRule.weekly_rest; staffMemberId: string; longestRestMinutes: number };

function dailyRestWarningOn(
  rota: Rota,
  { before, after, restMinutes }: DailyRestBreach<ShiftWithDepartment>,
): RestWarning[] {
  const daily = { rule: restRule.daily_rest, restMinutes };
  if (after.rotaId === rota.id) {
    return [{ ...daily, shiftId: after.id, otherShiftComes: otherShiftComes.before, otherShift: before }];
  }
  if (before.rotaId === rota.id) {
    return [{ ...daily, shiftId: before.id, otherShiftComes: otherShiftComes.after, otherShift: after }];
  }
  return [];
}

type FindRestWarningsArguments = { rota: Rota; weekStart: string; staffMemberIds: string[]; timeZone: string };

async function findRestWarnings(
  db: DbClient,
  { rota, weekStart, staffMemberIds, timeZone }: FindRestWarningsArguments,
): Promise<RestWarning[]> {
  const shifts = await findLiveShiftsOfStaffBetween(db, {
    staffMemberIds,
    from: zonedTimeToUtc({ localDate: addDays(weekStart, -NEIGHBOURING_DAYS), time: '00:00', timeZone }),
    to: zonedTimeToUtc({ localDate: addDays(weekStart, 7 + NEIGHBOURING_DAYS), time: '00:00', timeZone }),
  });
  const perStaffMember = staffMemberIds.map((staffMemberId) => ({
    staffMemberId,
    shifts: shifts.filter((shift) => shift.staffMemberId === staffMemberId),
  }));
  const daily = perStaffMember
    .flatMap(({ shifts: ofStaffMember }) => dailyRestBreaches(ofStaffMember))
    .flatMap((breach) => dailyRestWarningOn(rota, breach));
  const weekly = perStaffMember.flatMap(({ staffMemberId, shifts: ofStaffMember }): RestWarning[] => {
    const breach = weeklyRestBreach({ weekStart, shiftsOfOneStaffMember: ofStaffMember, timeZone });
    return breach ? [{ rule: restRule.weekly_rest, staffMemberId, ...breach }] : [];
  });
  return [...daily, ...weekly];
}

function shiftsInOtherDepartments(rota: Rota, shifts: ShiftWithDepartment[]) {
  return shifts.filter(({ departmentId }) => departmentId !== rota.departmentId);
}

function minutesInOtherDepartments(rota: Rota, shifts: ShiftWithDepartment[]) {
  const others = shiftsInOtherDepartments(rota, shifts);
  return [...new Set(others.map(({ department }) => department.name))].map((department) => ({
    department,
    minutes: minutesWorked(others.filter((shift) => shift.department.name === department)),
  }));
}

type FindWeekAcrossDepartmentsArguments = { rota: Rota; weekStart: string; staffMemberIds: string[] };

async function findWeekAcrossDepartments(
  db: DbClient,
  { rota, weekStart, staffMemberIds }: FindWeekAcrossDepartmentsArguments,
) {
  const [staff, shifts] = await Promise.all([
    findStaffMembers(db, staffMemberIds),
    findLiveShiftsOfStaffInWeek(db, staffMemberIds, weekStart),
  ]);
  const perStaffMember = staff.map((staffMember) => ({
    staffMember,
    shifts: shifts.filter(({ staffMemberId }) => staffMemberId === staffMember.id),
  }));
  const hours: StaffMemberWeekHours[] = perStaffMember.map(({ staffMember, shifts: ofStaffMember }) => ({
    staffMemberId: staffMember.id,
    workedMinutes: minutesWorked(ofStaffMember),
    targetMinutes: staffMember.targetMinutes,
    maximumMinutes: staffMember.maximumMinutes,
  }));
  const maximumHoursWarnings: MaximumHoursWarning[] = perStaffMember.flatMap(
    ({ staffMember, shifts: ofStaffMember }) => {
      const breach = maximumHoursBreach(staffMember.maximumMinutes, ofStaffMember);
      return breach
        ? [
            {
              staffMemberId: staffMember.id,
              ...breach,
              otherDepartments: minutesInOtherDepartments(rota, ofStaffMember),
            },
          ]
        : [];
    },
  );
  return { hours, maximumHoursWarnings, otherDepartmentShifts: shiftsInOtherDepartments(rota, shifts) };
}

function unavailableWarningsOf(
  shifts: Pick<Shift, 'id' | 'staffMemberId' | 'startsAt' | 'endsAt'>[],
  unavailable: WeekUnavailable,
  timeZone: string,
): UnavailableWarning[] {
  return shifts.flatMap(({ id, staffMemberId, startsAt, endsAt }) => {
    const clashes = unavailableClashesOf(
      { startsAt, endsAt },
      unavailableOfStaffMember(staffMemberId, unavailable),
      timeZone,
    );
    return clashes.length > 0 ? [{ shiftId: id, clashes }] : [];
  });
}

export interface RotaWeek {
  venue: Venue;
  rota: Rota;
  weekStart: string;
  staffMemberIdsOnRota: string[];
  shifts: Shift[];
}

export async function findShiftWarnings(
  db: DbClient,
  { venue, rota, weekStart, staffMemberIdsOnRota, shifts }: RotaWeek,
) {
  const [restWarnings, { hours, maximumHoursWarnings, otherDepartmentShifts }, unavailable] = await Promise.all([
    findRestWarnings(db, { rota, weekStart, staffMemberIds: staffMemberIdsOnRota, timeZone: venue.timeZone }),
    findWeekAcrossDepartments(db, { rota, weekStart, staffMemberIds: staffMemberIdsOnRota }),
    findUnavailableOfVenueInWeek(db, { venueId: venue.id, weekStart }),
  ]);
  return {
    restWarnings,
    hours,
    maximumHoursWarnings,
    otherDepartmentShifts,
    unavailableWarnings: unavailableWarningsOf(shifts, unavailable, venue.timeZone),
    unavailable,
  };
}
