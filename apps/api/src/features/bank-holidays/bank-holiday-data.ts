import type { BankHolidayArea } from '@rota-ready/shared';
import type { Prisma } from '#src/generated/prisma/client.js';
import type { DbClient } from '#src/lib/db.js';

const THE_ONE_COPY = 1n;

export function findBankHolidayCopy(db: DbClient) {
  return db.bankHolidayCopy.findUnique({ where: { id: THE_ONE_COPY } });
}

export function saveBankHolidayCopy(db: DbClient, bankHolidays: Prisma.InputJsonValue, refreshAfter: Date) {
  return db.bankHolidayCopy.upsert({
    where: { id: THE_ONE_COPY },
    create: { id: THE_ONE_COPY, bankHolidays, refreshAfter },
    update: { bankHolidays, refreshAfter },
  });
}

export function delayBankHolidayRefresh(db: DbClient, refreshAfter: Date) {
  return db.bankHolidayCopy.updateMany({ where: { id: THE_ONE_COPY }, data: { refreshAfter } });
}

export function setBankHolidayArea(db: DbClient, venueId: string, bankHolidayArea: BankHolidayArea) {
  return db.venue.update({ where: { id: venueId }, data: { bankHolidayArea } });
}
