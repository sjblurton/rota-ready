import {
  addDays,
  apiErrorCode,
  closedBy,
  closedDayOn,
  feature,
  formatLocalDate,
  matchShiftNeeds,
  minutesWorked,
  planAllows,
  roleNameKey,
  shiftEndsAt,
  shiftProposalSchema,
  shiftTimesIssue,
  unavailableOfStaffMember,
  UNTIL_CLOSE_END,
  untilCloseEndsAt,
  weekDays,
  weekStartOf,
  zonedTimeToUtc,
  type ClosedDay,
  type DepartmentClose,
  type DraftInstruction,
  type DraftRequest,
  type DraftShortfall,
  type ShiftNeed,
  type ShiftProposal,
} from '@rota-ready/shared';
import { DraftOutcome, RotaStatus, type Venue } from '#src/generated/prisma/client.js';
import type { AnswerModel } from '#src/lib/answer-model.js';
import type { Clock } from '#src/lib/clock.js';
import type { Db } from '#src/lib/db.js';
import { refuse, type Refused } from '#src/lib/service-result.js';
import { lockActiveStaffMemberUntilCommit } from '#src/features/staff-members/staff-member-data.js';
import { findDepartmentClose } from '#src/features/opening-hours/opening-hours-data.js';
import { findSpecialDaysFrom } from '#src/features/special-days/special-day-data.js';
import { findUnavailableDatesOfVenue } from '#src/features/unavailable-dates/unavailable-date-data.js';
import { findUnavailableEveryWeekOfVenue } from '#src/features/unavailable-every-week/unavailable-every-week-data.js';
import { hoursFromMinutes } from '#src/features/staff-members/weekly-hours.js';
import type { BankHolidayService } from '#src/features/bank-holidays/bank-holiday-service.js';
import { findShiftNeedsOfDepartment } from '#src/features/shift-needs/shift-need-data.js';
import { shareVenueUntilCommit } from '#src/features/venues/venue-data.js';
import {
  findActiveRoleOfDepartment,
  findActiveRolesOfDepartment,
  findLiveShiftsAround,
  findLiveShiftsOfDepartmentStartingBetween,
  findPublishedShiftsOfDepartmentStartingBetween,
  findPublishedWeekHoursOfDepartment,
  findPublishedWeeksOfDepartment,
  findRecentPublishedWeeksOfDepartment,
  findStaffMemberHoursOfWeek,
  findStaffWorkingDepartment,
  finishDraftRun,
  startDraftRun,
  addDraftInstruction,
  findDraftedShiftsOfWeek,
  findDraftInstructionsOfWeek,
  removeDraftInstruction,
} from './draft-data.js';
import {
  bankHolidayWeekendsTouching,
  draftPrompt,
  DRAFT_PAST_WEEKS,
  firstWeekOfYearBefore,
  PROPOSE_SHIFT_TOOL,
  repeatingSpecialDaysIn,
  weeksAYearAgoOf,
  type ShiftToDraftAround,
  type StaffMemberToDraft,
} from './draft-prompt.js';
import {
  addRotaRows,
  findOrStartRota,
  findRotaOfWeek,
  lockRotaUntilCommit,
  weekStartDate,
  type RotaDepartment,
} from './rota-data.js';
import { deleteShift } from './shift-service.js';
import { createShift, findOverlappingShift, type ShiftWithRole } from './shift-data.js';

const DRAFT_MAX_TURNS = 3;

const ADDED = 'Added.';

export interface DraftServiceDependencies {
  db: Db;
  answerModel: AnswerModel | null;
  clock: Clock;
  bankHolidays: BankHolidayService;
}

interface DraftDepartment extends RotaDepartment {
  name: string;
}

export type SavedShift = { shift: ShiftWithRole; rotaStatus: RotaStatus };

type SaveResult = ({ ok: true } & SavedShift) | { ok: false; reason: string };

export type DraftResult =
  | { ok: true; shortfalls: DraftShortfall[] }
  | { ok: false; stopped: true }
  | { ok: false; stopped: false; error: unknown };

function notAdded(reason: string): SaveResult {
  return { ok: false, reason };
}

const PUBLISHED_REPLY = 'The Rota has been Published, so no more Shifts can be added.';

function closedReply(departmentName: string, localDate: string, closed: ClosedDay) {
  const why = closed.closedBy === closedBy.specialDay ? 'for a Special Day' : 'on that day every week';
  return `The ${departmentName} Department is closed on ${formatLocalDate(localDate)} (${localDate}), ${why}. Only propose Shifts on days it is open.`;
}

function hoursOf(minutes: number) {
  return String(Number((minutes / 60).toFixed(2)));
}

function overMaximumReply(staffMemberKey: string, workedMinutes: number, maximumMinutes: number) {
  return `${staffMemberKey} would work ${hoursOf(workedMinutes)} hours this Week, counting their Shifts in every Department, which is ${hoursOf(workedMinutes - maximumMinutes)} over their Maximum Hours of ${hoursOf(maximumMinutes)}. Give them fewer or shorter Shifts, or give this Shift to someone else.`;
}

function endOf(proposal: ShiftProposal, startsAt: Date, departmentClose: DepartmentClose) {
  if (proposal.end === UNTIL_CLOSE_END) return untilCloseEndsAt(startsAt, departmentClose);
  return shiftEndsAt(proposal.date, proposal.start, proposal.end, departmentClose.timeZone);
}

function startOfDay(localDate: string, timeZone: string) {
  return zonedTimeToUtc(localDate, '00:00', timeZone);
}

interface ShiftToCover {
  id: string;
  roleId: string;
  startsAt: Date;
  endsAt: Date;
  untilClose: boolean;
}

function shortfallsOf(
  weekStart: string,
  shiftNeeds: ShiftNeed[],
  shifts: ShiftToCover[],
  departmentClose: DepartmentClose,
  roleNameOf: Map<string, string>,
): DraftShortfall[] {
  const shiftsToMatch = shifts.map(({ startsAt, endsAt, ...shift }) => ({
    ...shift,
    startsAt: startsAt.toISOString(),
    endsAt: endsAt.toISOString(),
  }));
  return matchShiftNeeds(weekDays(weekStart), shiftNeeds, shiftsToMatch, departmentClose).flatMap(
    ({ shiftNeed, date, startsAt, endsAt, shiftIds }) => {
      const short = shiftNeed.headcount - shiftIds.length;
      const role = roleNameOf.get(shiftNeed.roleId);
      if (short <= 0 || !role) return [];
      const untilClose = shiftNeed.endTime === null;
      const end = (endsAt ?? startsAt).toISOString();
      return [{ date, role, startsAt: startsAt.toISOString(), endsAt: end, untilClose, short }];
    },
  );
}

export function createDraftService({ db, answerModel, clock, bankHolidays }: DraftServiceDependencies) {
  function isAvailableFor(venue: Pick<Venue, 'plan'>) {
    return answerModel !== null && planAllows[venue.plan].features.includes(feature.draft_rota);
  }

  async function saveProposal(
    venue: Venue,
    department: DraftDepartment,
    weekStart: string,
    staffIdOf: Map<string, string>,
    draftRunId: string,
    input: unknown,
  ): Promise<SaveResult> {
    const parsed = shiftProposalSchema.safeParse(input);
    if (!parsed.success) return notAdded('The Shift was not in the shape the tool asks for.');
    const proposal = parsed.data;
    const staffMemberId = staffIdOf.get(proposal.staff_member);
    if (!staffMemberId) return notAdded(`${proposal.staff_member} is not a Staff Member in <staff>.`);
    const startsAt = zonedTimeToUtc(proposal.date, proposal.start, venue.timeZone);
    if (weekStartOf(startsAt, venue.timeZone) !== weekStart) return notAdded('The Shift does not start in this Week.');
    if (startsAt <= clock.now()) return notAdded('The Shift would already have started.');

    return db.$transaction(async (tx): Promise<SaveResult> => {
      const existingRota = await findRotaOfWeek(tx, department.id, weekStart);
      if (existingRota) await lockRotaUntilCommit(tx, existingRota.id);
      if (existingRota && existingRota.status !== RotaStatus.draft) return notAdded(PUBLISHED_REPLY);
      if (!(await lockActiveStaffMemberUntilCommit(tx, { id: staffMemberId, venueId: venue.id }))) {
        return notAdded(`${proposal.staff_member} no longer works here.`);
      }
      const role = await findActiveRoleOfDepartment(tx, department.id, roleNameKey(proposal.role));
      if (!role) return notAdded(`"${proposal.role}" is not one of this Department's Roles.`);
      await shareVenueUntilCommit(tx, venue.id);
      const departmentClose = await findDepartmentClose(tx, venue, department.id);
      const closed = closedDayOn(proposal.date, departmentClose);
      if (closed) return notAdded(closedReply(department.name, proposal.date, closed));
      const endsAt = endOf(proposal, startsAt, departmentClose);
      if (!endsAt) return notAdded('The Department has no close time after that start.');
      if (shiftTimesIssue(startsAt, endsAt)) return notAdded('The Shift is too long, or ends before it starts.');
      const times = { staffMemberId, startsAt, endsAt };
      if (await findOverlappingShift(tx, times)) {
        return notAdded(`${proposal.staff_member} already has a Shift at that time.`);
      }
      const { maximumMinutes, shifts: shiftsOfTheWeek } = await findStaffMemberHoursOfWeek(
        tx,
        staffMemberId,
        startOfDay(weekStart, venue.timeZone),
        startOfDay(addDays(weekStart, 7), venue.timeZone),
      );
      const workedMinutes = minutesWorked([...shiftsOfTheWeek, times]);
      if (maximumMinutes !== null && workedMinutes > maximumMinutes) {
        return notAdded(overMaximumReply(proposal.staff_member, workedMinutes, maximumMinutes));
      }
      const rota = await findOrStartRota(tx, department, weekStart);
      await lockRotaUntilCommit(tx, rota.id);
      if (rota.status !== RotaStatus.draft) return notAdded(PUBLISHED_REPLY);
      await addRotaRows(tx, rota.id, [staffMemberId]);
      const shift = await createShift(tx, {
        ...times,
        untilClose: proposal.end === UNTIL_CLOSE_END,
        roleId: role.id,
        venueId: venue.id,
        rotaId: rota.id,
        departmentId: department.id,
        draftRunId,
      });
      return { ok: true, shift, rotaStatus: rota.status };
    });
  }

  async function staffToDraft(venue: Venue, department: DraftDepartment): Promise<StaffMemberToDraft[]> {
    const [staff, dates, everyWeek] = await Promise.all([
      findStaffWorkingDepartment(db, venue.id, department.id),
      findUnavailableDatesOfVenue(db, venue.id),
      findUnavailableEveryWeekOfVenue(db, venue.id),
    ]);
    return staff.map(({ id, name, roles, usualRole, targetMinutes, maximumMinutes, note }) => {
      const unavailable = unavailableOfStaffMember(id, { dates, everyWeek });
      return {
        id,
        name,
        roles: roles.map(({ role }) => role.name),
        usualRole: usualRole.name,
        targetHours: hoursFromMinutes(targetMinutes),
        maximumHours: hoursFromMinutes(maximumMinutes),
        note,
        unavailable: {
          dates: unavailable.dates.map(({ firstDate, lastDate }) => ({ firstDate, lastDate })),
          everyWeek: unavailable.everyWeek.map(({ days, startsAt, endsAt }) => ({ days, startsAt, endsAt })),
        },
      };
    });
  }

  async function shortfallsOfWeek(venue: Venue, department: DraftDepartment, weekStart: string) {
    const { timeZone } = venue;
    const [shiftNeeds, roles, departmentClose, shifts] = await Promise.all([
      findShiftNeedsOfDepartment(db, department),
      findActiveRolesOfDepartment(db, department.id),
      findDepartmentClose(db, venue, department.id),
      findLiveShiftsOfDepartmentStartingBetween(
        db,
        department.id,
        startOfDay(weekStart, timeZone),
        startOfDay(addDays(weekStart, 7), timeZone),
      ),
    ]);
    const roleNameOf = new Map(roles.map(({ id, name }) => [id, name]));
    return shortfallsOf(weekStart, shiftNeeds, shifts, departmentClose, roleNameOf);
  }

  function publishedShiftsOfDays(venue: Venue, department: DraftDepartment, firstDay: string, lastDay: string) {
    const { timeZone } = venue;
    return findPublishedShiftsOfDepartmentStartingBetween(
      db,
      department.id,
      startOfDay(firstDay, timeZone),
      startOfDay(addDays(lastDay, 1), timeZone),
    );
  }

  async function weekToDraft(
    venue: Venue,
    department: DraftDepartment,
    weekStart: string,
    instructions: string[],
    previousDraft: ShiftToDraftAround[],
  ) {
    const { timeZone } = venue;
    const [staff, roles, shiftNeeds, departmentClose, specialDays, bankHolidaysOfVenue, pastWeeks, weeksAYearAgo, yearInHours] = await Promise.all([
      staffToDraft(venue, department),
      findActiveRolesOfDepartment(db, department.id),
      findShiftNeedsOfDepartment(db, department),
      findDepartmentClose(db, venue, department.id),
      findSpecialDaysFrom(db, venue, weekStart),
      bankHolidays.ofVenue(venue),
      findRecentPublishedWeeksOfDepartment(db, department.id, weekStart, DRAFT_PAST_WEEKS),
      findPublishedWeeksOfDepartment(db, department.id, weeksAYearAgoOf(weekStart)),
      findPublishedWeekHoursOfDepartment(db, department.id, firstWeekOfYearBefore(weekStart), weekStart),
    ]);
    const shifts = await findLiveShiftsAround(
      db,
      department.id,
      staff.map(({ id }) => id),
      startOfDay(addDays(weekStart, -1), timeZone),
      startOfDay(addDays(weekStart, 8), timeZone),
    );
    const bankHolidayWeekends = await Promise.all(
      bankHolidayWeekendsTouching(weekStart, bankHolidaysOfVenue).map(async (weekend) => ({
        weekend,
        shiftsLastYear: weekend.lastYear
          ? await publishedShiftsOfDays(venue, department, weekend.lastYear.firstDay, weekend.lastYear.date)
          : [],
      })),
    );
    const specialDaysLastTime = await Promise.all(
      repeatingSpecialDaysIn(weekStart, specialDays).map(async (specialDay) => ({
        specialDay,
        shifts: await publishedShiftsOfDays(venue, department, specialDay.lastTime, specialDay.lastTime),
      })),
    );
    return draftPrompt({
      venue,
      department,
      weekStart,
      roles,
      shiftNeeds,
      departmentClose,
      specialDays,
      bankHolidays: bankHolidaysOfVenue,
      staff,
      shifts,
      pastWeeks,
      weeksAYearAgo,
      yearInHours,
      bankHolidayWeekends,
      specialDaysLastTime,
      previousDraft,
      instructions,
    });
  }

  function removeDraftedShifts(department: DraftDepartment, weekStart: string) {
    return db.$transaction(async (tx) => {
      const rota = await findRotaOfWeek(tx, department.id, weekStart);
      if (!rota) return [];
      await lockRotaUntilCommit(tx, rota.id);
      if (rota.status !== RotaStatus.draft) return [];
      const drafted = await findDraftedShiftsOfWeek(tx, department.id, weekStartDate(weekStart));
      const now = clock.now();
      for (const shift of drafted) await deleteShift(tx, shift, now);
      return drafted;
    });
  }

  async function instructionsAfterAdding(venue: Venue, department: DraftDepartment, weekStart: string, text: string | null) {
    const stored = await findDraftInstructionsOfWeek(db, department.id, weekStartDate(weekStart));
    if (text === null || stored.at(-1)?.text === text) return stored.map((instruction) => instruction.text);
    await addDraftInstruction(db, {
      venueId: venue.id,
      departmentId: department.id,
      weekStart: weekStartDate(weekStart),
      text,
    });
    return [...stored.map((instruction) => instruction.text), text];
  }

  return {
    isAvailableFor,

    async instructions(department: DraftDepartment, weekStart: string): Promise<DraftInstruction[]> {
      return findDraftInstructionsOfWeek(db, department.id, weekStartDate(weekStart));
    },

    async removeInstruction(
      department: DraftDepartment,
      weekStart: string,
      id: string,
    ): Promise<{ ok: true } | Refused<'not_found'>> {
      if (!(await removeDraftInstruction(db, department.id, weekStartDate(weekStart), id))) {
        return refuse(apiErrorCode.not_found);
      }
      return { ok: true };
    },

    async start(
      venue: Venue,
      department: DraftDepartment,
      userId: string,
      weekStart: string,
      { instructions, revise }: DraftRequest,
      signal: AbortSignal,
    ): Promise<
      | { ok: true; draft: (onShift: (saved: SavedShift) => void) => Promise<DraftResult> }
      | Refused<'draft_unavailable' | 'rota_already_published' | 'shift_started'>
    > {
      if (!answerModel || !isAvailableFor(venue)) return refuse(apiErrorCode.draft_unavailable);
      if ((await findRotaOfWeek(db, department.id, weekStart))?.status === RotaStatus.published) {
        return refuse(apiErrorCode.rota_already_published);
      }
      const now = clock.now();
      if (weekStart <= weekStartOf(now, venue.timeZone)) return refuse(apiErrorCode.shift_started);
      const previousDraft = revise ? await removeDraftedShifts(department, weekStart) : [];
      const allInstructions = await instructionsAfterAdding(venue, department, weekStart, instructions);
      const { staffIdOf, ...prompt } = await weekToDraft(venue, department, weekStart, allInstructions, previousDraft);
      const run = await startDraftRun(db, {
        venueId: venue.id,
        departmentId: department.id,
        userId,
        weekStart: new Date(`${weekStart}T00:00:00Z`),
        startedAt: now,
      });

      return {
        ok: true,
        async draft(onShift) {
          let shiftsAdded = 0;
          let shiftsSkipped = 0;
          const ending = await answerModel.callTool({
            ...prompt,
            tool: PROPOSE_SHIFT_TOOL,
            maxTurns: DRAFT_MAX_TURNS,
            signal,
            async onToolCall(input) {
              const saved = await saveProposal(venue, department, weekStart, staffIdOf, run.id, input);
              if (!saved.ok) {
                shiftsSkipped += 1;
                return { accepted: false, reply: saved.reason };
              }
              shiftsAdded += 1;
              onShift(saved);
              return { accepted: true, reply: ADDED };
            },
          });
          const outcome = signal.aborted ? DraftOutcome.stopped : ending.ok ? DraftOutcome.done : DraftOutcome.failed;
          await finishDraftRun(db, run.id, { shiftsAdded, shiftsSkipped, outcome });
          if (signal.aborted) return { ok: false, stopped: true };
          if (!ending.ok) return { ok: false, stopped: false, error: ending.error };
          return { ok: true, shortfalls: await shortfallsOfWeek(venue, department, weekStart) };
        },
      };
    },
  };
}

export type DraftService = ReturnType<typeof createDraftService>;
