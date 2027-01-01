import {
  addDays,
  addsBarredDay,
  formatTime,
  localDateOf,
  shiftSkipCode,
  shiftTimesIssue,
  unmetShiftNeeds,
  weekDays,
  type ShiftNeedShortfall,
  type ShiftSkip,
} from '@rota-ready/shared';
import { setTimeout as sleep } from 'node:timers/promises';
import type { Venue } from '#src/generated/prisma/client.js';
import type { Clock } from '#src/lib/clock.js';
import type { Db } from '#src/lib/db.js';
import { reply } from '#src/contracts/endpoint.js';
import { DRAFT_IN_PROGRESS_FOR_MS, findDraftRunInProgress } from '#src/modules/draft/draft-limits.js';
import { findDatesWorked } from '#src/modules/draft/draft-worked-dates.js';
import type { RotaDepartment } from '#src/modules/rotas/rota-data.js';
import { findShiftRuleCheck } from '#src/modules/shifts/shift-rule-check.js';
import { closesOf } from '#src/modules/until-close/until-close.js';
import { findShiftNeedsWithRole, findShiftsOfDepartmentWeek, findStaffWithRoles } from './get-shortfalls-data.js';

const SAVING_CHECK_MS = 100;
const SAVING_CHECKS = 100;

type CreateGetShortfallsServiceArguments = { db: Db; clock: Clock };

type WaitForDraftToSaveArguments = { departmentId: string; weekStart: string };

type StaffMember = Awaited<ReturnType<typeof findStaffWithRoles>>[number];

type ShiftRuleCheck = Awaited<ReturnType<typeof findShiftRuleCheck>>;

type DaysWorked = { datesOf: Map<string, string[]>; weekStart: string; timeZone: string };

type CandidatesForArguments = {
  staff: StaffMember[];
  roleId: string;
  startsAt: Date;
  endsAt: Date | null;
  ruleCheck: ShiftRuleCheck;
  days: DaysWorked;
};

type ReasonsAgainstArguments = Omit<CandidatesForArguments, 'staff' | 'roleId'> & { staffMember: StaffMember };

function sixthDayReasons({ staffMember, startsAt, days }: ReasonsAgainstArguments): ShiftSkip[] {
  const { datesOf, weekStart, timeZone } = days;
  const dates = datesOf.get(staffMember.id) ?? [];
  const isBarred = addsBarredDay({ dates, date: localDateOf(startsAt, timeZone), weekStart });
  return isBarred ? [{ code: shiftSkipCode.sixth_day }] : [];
}

function reasonsAgainst(candidate: ReasonsAgainstArguments): ShiftSkip[] {
  const { staffMember, startsAt, endsAt, ruleCheck } = candidate;
  if (!endsAt) {
    return [{ code: shiftSkipCode.no_close }];
  }
  if (shiftTimesIssue(startsAt, endsAt)) {
    return [{ code: shiftSkipCode.bad_times }];
  }
  const broken = ruleCheck.brokenRulesOf({ ...staffMember, canWorkRole: true }, { startsAt, endsAt });
  return [...broken, ...sixthDayReasons(candidate)];
}

function candidatesFor({ staff, roleId, ...need }: CandidatesForArguments) {
  return staff
    .filter(({ roles }) => roles.some((role) => role.roleId === roleId))
    .map((staffMember) => ({
      staffMemberId: staffMember.id,
      name: staffMember.name,
      reasons: reasonsAgainst({ staffMember, ...need }),
    }))
    .toSorted((a, b) => Math.sign(a.reasons.length) - Math.sign(b.reasons.length));
}

export function createGetShortfallsService({ db, clock }: CreateGetShortfallsServiceArguments) {
  async function waitForDraftToSave({ departmentId, weekStart }: WaitForDraftToSaveArguments) {
    const startedAfter = new Date(clock.now().getTime() - DRAFT_IN_PROGRESS_FOR_MS);
    for (let checks = 0; checks < SAVING_CHECKS; checks += 1) {
      if (!(await findDraftRunInProgress(db, { departmentId, weekStart, startedAfter }))) {
        return;
      }
      await sleep(SAVING_CHECK_MS);
    }
  }

  return async function getShortfalls(venue: Venue, department: RotaDepartment, weekStart: string) {
    await waitForDraftToSave({ departmentId: department.id, weekStart });
    const [shiftNeeds, shifts, departmentClose] = await Promise.all([
      findShiftNeedsWithRole(db, department),
      findShiftsOfDepartmentWeek(db, { departmentId: department.id, weekStart }),
      closesOf(db, venue, department.id),
    ]);
    const roleOf = new Map(shiftNeeds.map(({ id, role }) => [id, role]));
    const unmet = unmetShiftNeeds({
      dates: weekDays(weekStart),
      shiftNeeds,
      departmentClose,
      shifts: shifts.map(({ startsAt, endsAt, ...shift }) => ({
        ...shift,
        startsAt: startsAt.toISOString(),
        endsAt: endsAt.toISOString(),
      })),
    });
    const staff = await findStaffWithRoles(db, {
      venueId: venue.id,
      roleIds: unmet.map(({ shiftNeed }) => shiftNeed.roleId),
    });
    const staffMemberIds = staff.map(({ id }) => id);
    const ruleCheck = await findShiftRuleCheck(db, { venue, departmentId: department.id, weekStart, staffMemberIds });
    const weeks = { from: addDays(weekStart, -7), to: addDays(weekStart, 7) };
    const datesOf = await findDatesWorked(db, { venue, staffMemberIds, weeks });
    const days = { datesOf, weekStart, timeZone: venue.timeZone };
    const shortfalls: ShiftNeedShortfall[] = unmet.map(({ shiftNeed, date, startsAt, endsAt, short }) => ({
      shiftNeedId: shiftNeed.id,
      date,
      role: roleOf.get(shiftNeed.id) ?? '',
      startTime: formatTime(startsAt, { timeZone: venue.timeZone }),
      endTime: shiftNeed.endTime,
      short,
      people: candidatesFor({ staff, roleId: shiftNeed.roleId, startsAt, endsAt, ruleCheck, days }),
    }));
    return reply(shortfalls);
  };
}

export type GetShortfallsService = ReturnType<typeof createGetShortfallsService>;
