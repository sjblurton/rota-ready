import {
  addDays,
  brokenShiftRules,
  roleNameKey,
  shiftEndsAt,
  shiftNeedsOn,
  shiftProposalSchema,
  shiftSkipCode,
  shiftTimesIssue,
  unavailableOfStaffMember,
  UNTIL_CLOSE_END,
  weekStartOf,
  zonedTimeToUtc,
  type ShiftNeed,
  type ShiftNeedOnDate,
  type ShiftProposal,
  type ShiftSkip,
  type SkippedShift,
} from '@rota-ready/shared';
import { RotaHistoryKind, RotaStatus, type Prisma, type Venue } from '#src/generated/prisma/client.js';
import type { Clock } from '#src/lib/clock.js';
import type { Db } from '#src/lib/db.js';
import { recordRotaHistory, shiftSnapshotOf } from '#src/modules/rota-history/rota-history.js';
import {
  addRotaRows,
  findOrStartRota,
  findRotaOfWeek,
  findUnavailableOfVenueInWeek,
  lockRotaUntilCommit,
  type RotaDepartment,
} from '#src/modules/rotas/rota-data.js';
import { findLiveShiftsOfStaffBetween, type ShiftWithRole } from '#src/modules/shifts/shift-data.js';
import { closesOf, untilCloseEnd } from '#src/modules/until-close/until-close.js';
import { lockActiveStaffMemberUntilCommit } from '#src/modules/staff-members/staff-member-data.js';
import { shareVenueUntilCommit } from '#src/modules/venues/venue-data.js';
import {
  createDraftedShift,
  findActiveRoleOfDepartment,
  findStaffMemberForRules,
} from '#src/routes/rota/draft/draft-data.js';
import { addedReply, shiftsOfWeek } from './draft-booked-hours.js';
import { skipReplies } from './draft-skip-reply.js';

export type SavedProposal =
  | { ok: true; shift: ShiftWithRole; rotaStatus: RotaStatus; reply: string }
  | { ok: false; skipped: SkippedShift; reply: string };

const REST_LOOKAROUND_DAYS = 2;
const DAYS_IN_WEEK = 7;

type IsFixedShiftNeedEndArguments = { needs: ShiftNeedOnDate[]; endsAt: Date };

function isFixedShiftNeedEnd({ needs, endsAt }: IsFixedShiftNeedEndArguments) {
  const atThatEnd = needs.filter((need) => need.endsAt?.getTime() === endsAt.getTime());
  return atThatEnd.length > 0 && atThatEnd.every(({ shiftNeed }) => shiftNeed.endTime !== null);
}

type EndOfArguments = {
  proposal: ShiftProposal;
  startsAt: Date;
  venue: Venue;
  closes: Parameters<typeof untilCloseEnd>[1];
  needsOfRole: ShiftNeedOnDate[];
};

function untilCloseEndOf(closeEndsAt: Date | null) {
  return closeEndsAt && { endsAt: closeEndsAt, untilClose: true };
}

function endOf({ proposal, startsAt, venue, closes, needsOfRole }: EndOfArguments) {
  const closeEndsAt = untilCloseEnd(startsAt, closes);
  if (proposal.end === UNTIL_CLOSE_END) {
    return untilCloseEndOf(closeEndsAt);
  }
  const endsAt = shiftEndsAt({
    localDate: proposal.date,
    startTime: proposal.start,
    endTime: proposal.end,
    timeZone: venue.timeZone,
  });
  const isAtClose = endsAt.getTime() === closeEndsAt?.getTime();
  return { endsAt, untilClose: isAtClose && !isFixedShiftNeedEnd({ needs: needsOfRole, endsAt }) };
}

interface ProposalContext {
  venue: Venue;
  userId: string;
  department: RotaDepartment & { name: string };
  weekStart: string;
  staffIdOf: Map<string, string>;
  staffNameOf: Map<string, string>;
  shiftNeeds: ShiftNeed[];
  draftRunId: string;
}

function skippedProposal(context: ProposalContext, proposal: ShiftProposal | null, reasons: ShiftSkip[]) {
  const skipped: SkippedShift = {
    staffMember: proposal ? (context.staffNameOf.get(proposal.staff_member) ?? null) : null,
    date: proposal?.date ?? null,
    start: proposal?.start ?? null,
    end: proposal?.end ?? null,
    role: proposal?.role ?? null,
    reasons,
  };
  const subject = { staffMember: proposal?.staff_member ?? 'The Staff Member', role: proposal?.role ?? 'that' };
  return { ok: false as const, skipped, reply: skipReplies(reasons, subject) };
}

type CreateSaveProposalArguments = { db: Db; clock: Clock };

type CheckRulesOfArguments = {
  context: ProposalContext;
  times: { staffMemberId: string; startsAt: Date; endsAt: Date };
  roleId: string;
};

type SaveCheckedArguments = {
  context: ProposalContext;
  proposal: ShiftProposal;
  staffMemberId: string;
  startsAt: Date;
};

async function checkRulesOf(
  tx: Prisma.TransactionClient,
  { context: { venue, department, weekStart }, times, roleId }: CheckRulesOfArguments,
) {
  const { staffMemberId, startsAt, endsAt } = times;
  const staffMember = await findStaffMemberForRules(tx, { staffMemberId, roleId });
  const unavailable = await findUnavailableOfVenueInWeek(tx, { venueId: venue.id, weekStart });
  const around = await findLiveShiftsOfStaffBetween(tx, {
    staffMemberIds: [staffMemberId],
    from: zonedTimeToUtc({
      localDate: addDays(weekStart, -REST_LOOKAROUND_DAYS),
      time: '00:00',
      timeZone: venue.timeZone,
    }),
    to: zonedTimeToUtc({
      localDate: addDays(weekStart, DAYS_IN_WEEK + REST_LOOKAROUND_DAYS),
      time: '00:00',
      timeZone: venue.timeZone,
    }),
  });
  const departmentClose = await closesOf(tx, venue, department.id);
  const reasons = brokenShiftRules({
    shift: { startsAt, endsAt },
    timeZone: venue.timeZone,
    departmentClose,
    staffMember: {
      maximumMinutes: staffMember.maximumMinutes,
      canWorkRole: staffMember.canWorkRole,
      unavailable: unavailableOfStaffMember(staffMemberId, unavailable),
    },
    otherShifts: around.map(({ startsAt: from, endsAt: to, department: { name } }) => ({
      startsAt: from,
      endsAt: to,
      department: name,
    })),
  });
  const booked = shiftsOfWeek([...around, times], { weekStart, timeZone: venue.timeZone });
  return { reasons, week: { shifts: booked, maximumMinutes: staffMember.maximumMinutes } };
}

export function createSaveProposal({ db, clock }: CreateSaveProposalArguments) {
  async function saveChecked(
    tx: Prisma.TransactionClient,
    { context, proposal, staffMemberId, startsAt }: SaveCheckedArguments,
  ) {
    const { venue, userId, department, weekStart, draftRunId } = context;
    const refuse = (...reasons: ShiftSkip[]) => skippedProposal(context, proposal, reasons);
    const existingRota = await findRotaOfWeek(tx, { departmentId: department.id, weekStart });
    if (existingRota) {
      await lockRotaUntilCommit(tx, existingRota.id);
    }
    if (existingRota && existingRota.status !== RotaStatus.draft) {
      return refuse({ code: shiftSkipCode.rota_published });
    }
    if (!(await lockActiveStaffMemberUntilCommit(tx, { id: staffMemberId, venueId: venue.id }))) {
      return refuse({ code: shiftSkipCode.staff_member_left });
    }
    const role = await findActiveRoleOfDepartment(tx, {
      departmentId: department.id,
      nameKey: roleNameKey(proposal.role),
    });
    if (!role) {
      return refuse({ code: shiftSkipCode.role_not_in_department });
    }
    await shareVenueUntilCommit(tx, venue.id);
    const closes = await closesOf(tx, venue, department.id);
    const needsOfRole = shiftNeedsOn(proposal.date, context.shiftNeeds, closes).filter(
      ({ shiftNeed }) => shiftNeed.roleId === role.id,
    );
    const end = endOf({ proposal, startsAt, venue, closes, needsOfRole });
    if (!end) {
      return refuse({ code: shiftSkipCode.no_close });
    }
    const { endsAt, untilClose } = end;
    if (shiftTimesIssue(startsAt, endsAt)) {
      return refuse({ code: shiftSkipCode.bad_times });
    }
    const times = { staffMemberId, startsAt, endsAt };
    const { reasons, week } = await checkRulesOf(tx, { context, times, roleId: role.id });
    if (reasons.length > 0) {
      return refuse(...reasons);
    }
    const rota = await findOrStartRota(tx, department, weekStart);
    await lockRotaUntilCommit(tx, rota.id);
    if (rota.status !== RotaStatus.draft) {
      return refuse({ code: shiftSkipCode.rota_published });
    }
    const addedRow = await addRotaRows(tx, rota.id, [staffMemberId]);
    const shift = await createDraftedShift(tx, {
      ...times,
      untilClose,
      roleId: role.id,
      venueId: venue.id,
      rotaId: rota.id,
      departmentId: department.id,
      draftRunId,
    });
    await recordRotaHistory(
      tx,
      clock.now(),
      ...(addedRow.count === 1
        ? [
            {
              venueId: venue.id,
              rotaId: rota.id,
              userId,
              kind: RotaHistoryKind.row_added,
              staffMemberId: staffMemberId,
            },
          ]
        : []),
      {
        venueId: venue.id,
        rotaId: rota.id,
        userId,
        kind: RotaHistoryKind.shift_drafted,
        shiftId: shift.id,
        after: shiftSnapshotOf(shift),
      },
    );
    const reply = addedReply({
      staffMember: context.staffNameOf.get(proposal.staff_member) ?? '',
      turnedUntilClose: untilClose && proposal.end !== UNTIL_CLOSE_END,
      ...week,
    });
    return { ok: true as const, shift, rotaStatus: rota.status, reply };
  }

  return async function saveProposal(context: ProposalContext, input: unknown): Promise<SavedProposal> {
    const parsed = shiftProposalSchema.safeParse(input);
    if (!parsed.success) {
      return skippedProposal(context, null, [{ code: shiftSkipCode.bad_proposal }]);
    }
    const proposal = parsed.data;
    const staffMemberId = context.staffIdOf.get(proposal.staff_member);
    if (!staffMemberId) {
      return skippedProposal(context, proposal, [{ code: shiftSkipCode.unknown_staff_member }]);
    }
    const { venue, weekStart } = context;
    const startsAt = zonedTimeToUtc({ localDate: proposal.date, time: proposal.start, timeZone: venue.timeZone });
    if (weekStartOf(startsAt, venue.timeZone) !== weekStart) {
      return skippedProposal(context, proposal, [{ code: shiftSkipCode.outside_week }]);
    }
    if (startsAt <= clock.now()) {
      return skippedProposal(context, proposal, [{ code: shiftSkipCode.already_started }]);
    }
    return db.$transaction((tx) => saveChecked(tx, { context, proposal, staffMemberId, startsAt }));
  };
}
