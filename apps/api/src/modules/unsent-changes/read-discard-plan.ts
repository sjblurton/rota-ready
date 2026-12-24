import { createHash } from 'node:crypto';
import { RotaStatus, type Prisma, type Venue } from '#src/generated/prisma/client.js';
import { findStaffMembers, type RotaDepartment } from '#src/modules/rotas/rota-data.js';
import { findLiveAndNotifiedShiftsOfRota } from '#src/modules/shift-notifications/shift-notification-data.js';
import { sentUpdateOf } from '#src/modules/shift-notifications/shift-notification.js';
import { findLiveShiftsOfStaffBetween, type NotifiedShiftTimes } from '#src/modules/shifts/shift-data.js';
import { lockActiveStaffMembersUntilCommit } from '#src/modules/staff-members/staff-member-data.js';
import { closesOf, closeToFollow } from '#src/modules/until-close/until-close.js';
import { shareVenueUntilCommit } from '#src/modules/venues/venue-data.js';
import { planDiscard, type UnsentShift } from './plan-discard.js';

async function findUnsentShifts(tx: Prisma.TransactionClient, rotaId: string): Promise<UnsentShift[]> {
  const shifts = await findLiveAndNotifiedShiftsOfRota(tx, rotaId);
  return shifts.flatMap((shift) => {
    const update = sentUpdateOf(shift, RotaStatus.published);
    return update ? [{ shiftId: shift.id, current: update.nowNotified, lastSent: update.notifiedBefore }] : [];
  });
}

function followsTheSameClose(current: NotifiedShiftTimes | null, lastSent: NotifiedShiftTimes) {
  return current?.untilClose === true && current.startsAt.getTime() === lastSent.startsAt.getTime();
}

type EndAtTodaysCloseArguments = { venue: Venue; department: RotaDepartment; unsent: UnsentShift[] };

async function endAtTodaysClose(
  tx: Prisma.TransactionClient,
  { venue, department, unsent }: EndAtTodaysCloseArguments,
) {
  if (unsent.every(({ lastSent }) => !lastSent?.untilClose)) {
    return unsent;
  }
  const close = await closesOf(tx, venue, department.id);
  return unsent.map(({ shiftId, current, lastSent }) => {
    if (!lastSent?.untilClose) {
      return { shiftId, current, lastSent };
    }
    const endsAt = followsTheSameClose(current, lastSent) ? current?.endsAt : closeToFollow(lastSent.startsAt, close);
    return { shiftId, current, lastSent: { ...lastSent, endsAt: endsAt ?? lastSent.endsAt } };
  });
}

async function findUntouchedShifts(tx: Prisma.TransactionClient, unsent: UnsentShift[]) {
  const lastSent = unsent.flatMap((change) => change.lastSent ?? []);
  if (lastSent.length === 0) {
    return [];
  }
  const starts = lastSent.map(({ startsAt }) => startsAt.getTime());
  const ends = lastSent.map(({ endsAt }) => endsAt.getTime());
  const from = Math.min(...starts);
  const to = Math.max(...ends);
  const shifts = await findLiveShiftsOfStaffBetween(tx, {
    staffMemberIds: lastSent.map(({ staffMemberId }) => staffMemberId),
    from: new Date(from),
    to: new Date(to),
  });
  const unsentIds = new Set(unsent.map(({ shiftId }) => shiftId));
  return shifts.filter(({ id }) => !unsentIds.has(id));
}

function fingerprintOf(plan: ReturnType<typeof planDiscard>) {
  return createHash('sha256').update(JSON.stringify(plan)).digest('base64url');
}

type ReadDiscardPlanArguments = {
  venue: Venue;
  department: RotaDepartment;
  rotaId: string;
  now: Date;
};

export async function readDiscardPlan(
  tx: Prisma.TransactionClient,
  { venue, department, rotaId, now }: ReadDiscardPlanArguments,
) {
  await shareVenueUntilCommit(tx, venue.id);
  const unsent = await endAtTodaysClose(tx, { venue, department, unsent: await findUnsentShifts(tx, rotaId) });
  const toRestore = [...new Set(unsent.flatMap(({ lastSent }) => lastSent?.staffMemberId ?? []))];
  const active = await lockActiveStaffMembersUntilCommit(tx, venue.id, toRestore);
  const changes = planDiscard({
    unsent,
    untouched: await findUntouchedShifts(tx, unsent),
    archivedStaffMemberIds: new Set(toRestore.filter((id) => !active.has(id))),
    now,
  });
  const named = await findStaffMembers(
    tx,
    changes.flatMap(({ current, lastSent }) => [current, lastSent].flatMap((times) => times?.staffMemberId ?? [])),
  );
  return {
    changes,
    seen: fingerprintOf(changes),
    nameOf: new Map(named.map(({ id, name }) => [id, name])),
  };
}
