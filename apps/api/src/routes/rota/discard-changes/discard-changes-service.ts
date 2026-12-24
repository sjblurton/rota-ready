import { apiErrorCode } from '@rota-ready/shared';
import { RotaHistoryKind, RotaStatus, type Prisma, type Venue } from '#src/generated/prisma/client.js';
import type { Clock } from '#src/lib/clock.js';
import type { Db } from '#src/lib/db.js';
import { refuse, type Refused } from '#src/lib/service-result.js';
import { recordRotaHistory } from '#src/modules/rota-history/rota-history.js';
import { addRotaRows, findRotaOfWeek, lockRotaUntilCommit, type RotaDepartment } from '#src/modules/rotas/rota-data.js';
import type { NotifiedShiftTimes } from '#src/modules/shifts/shift-data.js';
import type { PlannedDiscard } from '#src/modules/unsent-changes/plan-discard.js';
import { readDiscardPlan } from '#src/modules/unsent-changes/read-discard-plan.js';
import { deleteShiftsAddedSince, findShiftEdits, putShiftBack } from './discard-changes-data.js';
import { roleBeforeTheMove } from '#src/routes/rota/discard-changes/service-utils/role-before-the-move.js';

type CreateDiscardChangesServiceArguments = { db: Db; clock: Clock };

type DiscardChangesArguments = {
  venue: Venue;
  userId: string;
  department: RotaDepartment;
  weekStart: string;
  seen: string;
};

async function putBack(tx: Prisma.TransactionClient, { shiftId, current, lastSent }: PlannedDiscard) {
  if (!lastSent) {
    return;
  }
  const { staffMemberId } = lastSent;
  const wasMovedAway = current !== null && current.staffMemberId !== staffMemberId;
  const roleId = wasMovedAway ? roleBeforeTheMove(await findShiftEdits(tx, shiftId), staffMemberId) : undefined;
  await putShiftBack(tx, shiftId, { ...lastSent, roleId });
}

function historyOf(shiftId: string, times: NotifiedShiftTimes | null) {
  if (!times) {
    return [];
  }
  const { staffMemberId, startsAt, endsAt, untilClose } = times;
  return [{ shiftId, staffMemberId, startsAt: startsAt.toISOString(), endsAt: endsAt.toISOString(), untilClose }];
}

function historyOfDiscard(discarded: PlannedDiscard[]) {
  return {
    before: { shifts: discarded.flatMap(({ shiftId, current }) => historyOf(shiftId, current)) },
    after: { shifts: discarded.flatMap(({ shiftId, lastSent }) => historyOf(shiftId, lastSent)) },
  };
}

export function createDiscardChangesService({ db, clock }: CreateDiscardChangesServiceArguments) {
  return async function discardChanges({
    venue,
    userId,
    department,
    weekStart,
    seen,
  }: DiscardChangesArguments): Promise<Refused<'rota_not_published' | 'rota_changed_since_seen'> | { ok: true }> {
    const rota = await findRotaOfWeek(db, { departmentId: department.id, weekStart });
    if (rota?.status !== RotaStatus.published) {
      return refuse(apiErrorCode.rota_not_published);
    }
    return db.$transaction(async (tx) => {
      await lockRotaUntilCommit(tx, rota.id);
      const now = clock.now();
      const plan = await readDiscardPlan(tx, { venue, department, rotaId: rota.id, now });
      if (plan.seen !== seen) {
        return refuse(apiErrorCode.rota_changed_since_seen);
      }
      const discarded = plan.changes.filter(({ keptReason }) => keptReason === null);
      if (discarded.length === 0) {
        return { ok: true as const };
      }
      await deleteShiftsAddedSince(
        tx,
        discarded.filter(({ lastSent }) => lastSent === null).map(({ shiftId }) => shiftId),
      );
      for (const change of discarded) {
        await putBack(tx, change);
      }
      await addRotaRows(
        tx,
        rota.id,
        discarded.flatMap(({ lastSent }) => lastSent?.staffMemberId ?? []),
      );
      await recordRotaHistory(tx, now, {
        venueId: venue.id,
        rotaId: rota.id,
        userId,
        kind: RotaHistoryKind.changes_discarded,
        ...historyOfDiscard(discarded),
      });
      return { ok: true as const };
    });
  };
}

export type DiscardChangesService = ReturnType<typeof createDiscardChangesService>;
