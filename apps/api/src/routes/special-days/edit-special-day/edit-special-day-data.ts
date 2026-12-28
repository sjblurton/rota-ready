import type { DbClient } from '#src/lib/db.js';
import { localDateColumn } from '#src/lib/local-date-column.js';
import {
  departmentRows,
  periodRows,
  specialDayColumns,
  storedSpecialDayOfRow,
  type SpecialDayToSave,
  type SpecialDayVenueKey,
  type StoredSpecialDay,
} from '#src/modules/special-days/special-day-data.js';

type ReplaceSpecialDayArguments = {
  venue: SpecialDayVenueKey;
  id: string;
  toSave: SpecialDayToSave;
  keepsOriginalDate: boolean;
};

export async function replaceSpecialDay(
  db: DbClient,
  {
    venue,
    id,
    toSave: { date, note, periods, departments, repeatsEveryYear, followsBankHoliday },
    keepsOriginalDate,
  }: ReplaceSpecialDayArguments,
): Promise<StoredSpecialDay> {
  const row = await db.specialDay.update({
    where: { id },
    data: {
      date: localDateColumn(date),
      note,
      repeatsEveryYear,
      repeatsUntil: null,
      ...(!keepsOriginalDate && { originalDate: null }),
      followsBankHoliday,
      periods: { deleteMany: {}, create: periodRows(periods) },
      departments: { deleteMany: {}, create: departmentRows(departments) },
    },
    select: specialDayColumns,
  });
  return storedSpecialDayOfRow(db, venue, row);
}
