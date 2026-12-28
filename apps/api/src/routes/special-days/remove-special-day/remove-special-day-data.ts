import type { DbClient } from '#src/lib/db.js';
import { localDateColumn } from '#src/lib/local-date-column.js';

type StopRepeatingAfterArguments = { id: string; lastDate: string };

export async function stopRepeatingAfter(db: DbClient, { id, lastDate }: StopRepeatingAfterArguments) {
  await db.specialDay.update({ where: { id }, data: { repeatsUntil: localDateColumn(lastDate) } });
}

export async function deleteSpecialDay(db: DbClient, id: string) {
  await db.specialDay.delete({ where: { id } });
}

export async function findIdsAddedBefore(db: DbClient, id: string): Promise<Set<string>> {
  const { venueId, createdAt } = await db.specialDay.findUniqueOrThrow({
    where: { id },
    select: { venueId: true, createdAt: true },
  });
  const earlier = await db.specialDay.findMany({
    where: { venueId, createdAt: { lt: createdAt } },
    select: { id: true },
  });
  return new Set(earlier.map((specialDay) => specialDay.id));
}
