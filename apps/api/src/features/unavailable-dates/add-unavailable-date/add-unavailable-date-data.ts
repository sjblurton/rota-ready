import type { UnavailableDate, UnavailableDateRequest } from '@rota-ready/shared';
import type { DbClient } from '#src/lib/db.js';
import { localDateColumn } from '#src/lib/local-date-column.js';
import { unavailableDateColumns, unavailableDateOf } from '#src/features/unavailable-dates/unavailable-date-data.js';

export async function createUnavailableDate(
  db: DbClient,
  staffMemberId: string,
  { firstDate, lastDate, note }: UnavailableDateRequest,
): Promise<UnavailableDate> {
  return unavailableDateOf(
    await db.unavailableDate.create({
      data: { staffMemberId, firstDate: localDateColumn(firstDate), lastDate: localDateColumn(lastDate), note },
      select: unavailableDateColumns,
    }),
  );
}
