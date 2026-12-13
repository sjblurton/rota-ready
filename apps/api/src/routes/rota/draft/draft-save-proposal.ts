import {
  roleNameKey,
  shiftEndsAt,
  shiftProposalSchema,
  shiftTimesIssue,
  UNTIL_CLOSE_END,
  weekStartOf,
  zonedTimeToUtc,
  type ShiftProposal,
} from '@rota-ready/shared';
import { RotaStatus, type Prisma, type Venue } from '#src/generated/prisma/client.js';
import type { Clock } from '#src/lib/clock.js';
import type { Db } from '#src/lib/db.js';
import {
  addRotaRows,
  findOrStartRota,
  findRotaOfWeek,
  lockRotaUntilCommit,
  type RotaDepartment,
} from '#src/modules/rotas/rota-data.js';
import { findOverlappingShift, type ShiftWithRole } from '#src/modules/shifts/shift-data.js';
import { closesOf, untilCloseEnd } from '#src/modules/until-close/until-close.js';
import { lockActiveStaffMemberUntilCommit } from '#src/routes/staff-members/staff-member-data.js';
import { shareVenueUntilCommit } from '#src/routes/venues/venue-data.js';
import { createDraftedShift, findActiveRoleOfDepartment } from './draft-data.js';

export type SavedProposal = { ok: true; shift: ShiftWithRole; rotaStatus: RotaStatus } | { ok: false; reason: string };

function notAdded(reason: string): SavedProposal {
  return { ok: false, reason };
}

const PUBLISHED_REPLY = 'The Rota has been Published, so no more Shifts can be added.';

function endOf(proposal: ShiftProposal, startsAt: Date, venue: Venue, closes: Parameters<typeof untilCloseEnd>[1]) {
  if (proposal.end === UNTIL_CLOSE_END) return untilCloseEnd(startsAt, closes);
  return shiftEndsAt(proposal.date, proposal.start, proposal.end, venue.timeZone);
}

interface ProposalContext {
  venue: Venue;
  department: RotaDepartment;
  weekStart: string;
  staffIdOf: Map<string, string>;
  draftRunId: string;
}

export function createSaveProposal({ db, clock }: { db: Db; clock: Clock }) {
  async function saveChecked(
    tx: Prisma.TransactionClient,
    { venue, department, weekStart, draftRunId }: ProposalContext,
    proposal: ShiftProposal,
    staffMemberId: string,
    startsAt: Date,
  ): Promise<SavedProposal> {
    const existingRota = await findRotaOfWeek(tx, department.id, weekStart);
    if (existingRota) await lockRotaUntilCommit(tx, existingRota.id);
    if (existingRota && existingRota.status !== RotaStatus.draft) return notAdded(PUBLISHED_REPLY);
    if (!(await lockActiveStaffMemberUntilCommit(tx, { id: staffMemberId, venueId: venue.id }))) {
      return notAdded(`${proposal.staff_member} no longer works here.`);
    }
    const role = await findActiveRoleOfDepartment(tx, department.id, roleNameKey(proposal.role));
    if (!role) return notAdded(`"${proposal.role}" is not one of this Department's Roles.`);
    await shareVenueUntilCommit(tx, venue.id);
    const endsAt = endOf(proposal, startsAt, venue, await closesOf(tx, venue, department.id));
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
    const shift = await createDraftedShift(tx, {
      ...times,
      untilClose: proposal.end === UNTIL_CLOSE_END,
      roleId: role.id,
      venueId: venue.id,
      rotaId: rota.id,
      departmentId: department.id,
      draftRunId,
    });
    return { ok: true, shift, rotaStatus: rota.status };
  }

  return async function saveProposal(context: ProposalContext, input: unknown): Promise<SavedProposal> {
    const parsed = shiftProposalSchema.safeParse(input);
    if (!parsed.success) return notAdded('The Shift was not in the shape the tool asks for.');
    const proposal = parsed.data;
    const staffMemberId = context.staffIdOf.get(proposal.staff_member);
    if (!staffMemberId) return notAdded(`${proposal.staff_member} is not a Staff Member in <staff>.`);
    const { venue, weekStart } = context;
    const startsAt = zonedTimeToUtc(proposal.date, proposal.start, venue.timeZone);
    if (weekStartOf(startsAt, venue.timeZone) !== weekStart) return notAdded('The Shift does not start in this Week.');
    if (startsAt <= clock.now()) return notAdded('The Shift would already have started.');
    return db.$transaction((tx) => saveChecked(tx, context, proposal, staffMemberId, startsAt));
  };
}

export type SaveProposal = ReturnType<typeof createSaveProposal>;
