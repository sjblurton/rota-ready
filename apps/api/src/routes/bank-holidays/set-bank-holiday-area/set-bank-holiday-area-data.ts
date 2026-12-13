import type { BankHolidayArea } from '@rota-ready/shared';
import type { DbClient } from '#src/lib/db.js';

export function setBankHolidayArea(db: DbClient, venueId: string, bankHolidayArea: BankHolidayArea) {
  return db.venue.update({ where: { id: venueId }, data: { bankHolidayArea } });
}
