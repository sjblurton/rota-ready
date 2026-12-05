import {
  addDays,
  apiErrorCode,
  feature,
  planAllows,
  roleNameKey,
  shiftEndsAt,
  shiftProposalSchema,
  shiftTimesIssue,
  UNTIL_CLOSE_END,
  untilCloseEndsAt,
  weekStartOf,
  zonedTimeToUtc,
  type DraftRequest,
  type ShiftProposal,
} from '@rota-ready/shared';
import { DraftOutcome, RotaStatus, type Prisma, type Venue } from '#src/generated/prisma/client.js';
import type { AnswerModel } from '#src/lib/answer-model.js';
import type { Clock } from '#src/lib/clock.js';
import type { Db } from '#src/lib/db.js';
import { refuse, type Refused } from '#src/lib/service-result.js';
import { lockActiveStaffMemberUntilCommit } from '#src/features/staff-members/staff-member-data.js';
import { findDepartmentCloseOf } from '#src/features/opening-hours/opening-hours-data.js';
import { shareVenueUntilCommit } from '#src/features/venues/venue-data.js';
import {
  findActiveRoleOfDepartment,
  findActiveRolesOfDepartment,
  findLiveShiftsOfStaffInWeek,
  findStaffWorkingDepartment,
  finishDraftRun,
  startDraftRun,
  type ShiftOfStaffInWeek,
} from './draft-data.js';
import { draftPrompt, PROPOSE_SHIFT_TOOL, type StaffMemberToDraft } from './draft-prompt.js';
import { addRotaRows, findOrStartRota, findRotaOfWeek, lockRotaUntilCommit, type RotaDepartment } from './rota-data.js';
import { createShift, findOverlappingShift, type ShiftWithRole } from './shift-data.js';

const DRAFT_MAX_TURNS = 3;

const ADDED = 'Added.';

export interface DraftServiceDependencies {
  db: Db;
  answerModel: AnswerModel | null;
  clock: Clock;
}

interface DraftDepartment extends RotaDepartment {
  name: string;
}

export type SavedShift = { shift: ShiftWithRole; rotaStatus: RotaStatus };

type SaveResult = ({ ok: true } & SavedShift) | { ok: false; reason: string };

export type DraftResult = { ok: true } | { ok: false; stopped: true } | { ok: false; stopped: false; error: unknown };

function notAdded(reason: string): SaveResult {
  return { ok: false, reason };
}

const PUBLISHED_REPLY = 'The Rota has been Published, so no more Shifts can be added.';

function keyedStaff(staff: Awaited<ReturnType<typeof findStaffWorkingDepartment>>) {
  return staff.map(({ id, name, roles }, index) => ({
    id,
    key: `s${index + 1}`,
    name,
    roles: roles.map(({ role }) => role.name),
  }));
}

function shiftsToDraftAround(
  shifts: ShiftOfStaffInWeek[],
  keyOf: Map<string, string>,
  departmentId: string,
) {
  return shifts.flatMap(({ staffMemberId, departmentId: shiftDepartmentId, startsAt, endsAt, role, department }) => {
    const staffKey = keyOf.get(staffMemberId);
    if (!staffKey) return [];
    const inDepartment = shiftDepartmentId === departmentId;
    return [{ staffKey, inDepartment, departmentName: department.name, roleName: role.name, startsAt, endsAt }];
  });
}

export function createDraftService({ db, answerModel, clock }: DraftServiceDependencies) {
  function isAvailableFor(venue: Pick<Venue, 'plan'>) {
    return answerModel !== null && planAllows[venue.plan].features.includes(feature.draft_rota);
  }

  async function resolveEnd(tx: Prisma.TransactionClient, department: DraftDepartment, startsAt: Date, proposal: ShiftProposal, timeZone: string) {
    if (proposal.end !== UNTIL_CLOSE_END) return shiftEndsAt(proposal.date, proposal.start, proposal.end, timeZone);
    await shareVenueUntilCommit(tx, department.venueId);
    return untilCloseEndsAt(startsAt, await findDepartmentCloseOf(tx, department));
  }

  async function saveProposal(
    venue: Venue,
    department: DraftDepartment,
    weekStart: string,
    staffIdOf: Map<string, string>,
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
      const endsAt = await resolveEnd(tx, department, startsAt, proposal, venue.timeZone);
      if (!endsAt) return notAdded('The Department has no close time after that start.');
      if (shiftTimesIssue(startsAt, endsAt)) return notAdded('The Shift is too long, or ends before it starts.');
      const times = { staffMemberId, startsAt, endsAt };
      if (await findOverlappingShift(tx, times)) {
        return notAdded(`${proposal.staff_member} already has a Shift at that time.`);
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
      });
      return { ok: true, shift, rotaStatus: rota.status };
    });
  }

  async function weekToDraft(venue: Venue, department: DraftDepartment, weekStart: string, instructions: string | null) {
    const staff = keyedStaff(await findStaffWorkingDepartment(db, venue.id, department.id));
    const roles = await findActiveRolesOfDepartment(db, department.id);
    const from = zonedTimeToUtc(weekStart, '00:00', venue.timeZone);
    const to = zonedTimeToUtc(addDays(weekStart, 7), '00:00', venue.timeZone);
    const shifts = await findLiveShiftsOfStaffInWeek(db, staff.map(({ id }) => id), from, to);
    const keyOf = new Map(staff.map(({ id, key }) => [id, key]));
    const staffToDraft: StaffMemberToDraft[] = staff.map(({ key, name, roles: canWork }) => ({ key, name, roles: canWork }));
    return {
      staffIdOf: new Map(staff.map(({ id, key }) => [key, id])),
      prompt: draftPrompt({
        venue,
        departmentName: department.name,
        weekStart,
        roles: roles.map(({ name }) => name),
        staff: staffToDraft,
        shifts: shiftsToDraftAround(shifts, keyOf, department.id),
        instructions,
      }),
    };
  }

  return {
    isAvailableFor,

    async start(
      venue: Venue,
      department: DraftDepartment,
      userId: string,
      weekStart: string,
      { instructions }: DraftRequest,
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
      const { staffIdOf, prompt } = await weekToDraft(venue, department, weekStart, instructions);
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
              const saved = await saveProposal(venue, department, weekStart, staffIdOf, input);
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
          return ending.ok ? { ok: true } : { ok: false, stopped: false, error: ending.error };
        },
      };
    },
  };
}

export type DraftService = ReturnType<typeof createDraftService>;
