import type { DbClient } from '#src/lib/db.js';
import { localDateColumn } from '#src/lib/local-date-column.js';

type StopRepeatingAfterArguments = { id: string; lastDate: string };

export async function stopRepeatingAfter(db: DbClient, { id, lastDate }: StopRepeatingAfterArguments) {
  await db.specialDay.update({ where: { id }, data: { repeatsUntil: localDateColumn(lastDate) } });
}

export async function deleteSpecialDay(db: DbClient, id: string) {
  await db.specialDay.delete({ where: { id } });
}
