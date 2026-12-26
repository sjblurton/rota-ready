import { RotaHistoryKind, type Prisma, type Rota } from '#src/generated/prisma/client.js';
import { findLastSentUpdates, findRowChangesSince } from './unsent-changes-data.js';

export async function findRemovedSinceStaffWereTold(tx: Prisma.TransactionClient, rota: Rota) {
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
  return [...firstChanges].flatMap(([id, kind]) => (kind === RotaHistoryKind.row_removed ? id : []));
}
