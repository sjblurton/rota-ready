import { RotaHistoryKind, type Prisma, type Rota } from '#src/generated/prisma/client.js';
import { lockActiveStaffMembersUntilCommit } from '#src/modules/staff-members/staff-member-data.js';
import { findLastSentUpdates, findRowChangesSince } from '#src/routes/rota/discard-changes/discard-changes-data.js';

type RemovedSinceStaffWereToldArguments = { venueId: string; rota: Rota };

export async function removedSinceStaffWereTold(
  tx: Prisma.TransactionClient,
  { venueId, rota }: RemovedSinceStaffWereToldArguments,
) {
  const sent = await findLastSentUpdates(tx, rota.id);
  const since = sent?.occurredAt ?? rota.publishedAt;
  if (!since) {
    return [];
  }
  const firstChanges = new Map<string, RotaHistoryKind>();
  const rowChanges = await findRowChangesSince(tx, { rotaId: rota.id, since });
  for (const { kind, staffMemberId } of rowChanges) {
    if (staffMemberId && !firstChanges.has(staffMemberId)) {
      firstChanges.set(staffMemberId, kind);
    }
  }
  const removed = [...firstChanges].flatMap(([id, kind]) => (kind === RotaHistoryKind.row_removed ? id : []));
  const active = await lockActiveStaffMembersUntilCommit(tx, venueId, removed);
  return removed.filter((id) => active.has(id));
}
