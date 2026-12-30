import type { DbClient } from '#src/lib/db.js';

type FindDraftedShiftsStartingAfterArguments = { rotaId: string; shiftIds: string[]; after: Date };

export function findDraftedShiftsStartingAfter(
  db: DbClient,
  { rotaId, shiftIds, after }: FindDraftedShiftsStartingAfterArguments,
) {
  return db.shift.findMany({
    where: { rotaId, id: { in: shiftIds }, draftRunId: { not: null }, deletedAt: null, startsAt: { gt: after } },
    orderBy: [{ startsAt: 'asc' }, { createdAt: 'asc' }],
  });
}
