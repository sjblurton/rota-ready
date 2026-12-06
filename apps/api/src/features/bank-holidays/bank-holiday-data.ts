import { bankHolidayAreaSchema, bankHolidaySchema, type BankHoliday, type BankHolidayArea } from '@rota-ready/shared';
import { z } from 'zod';
import type { Prisma } from '#src/generated/prisma/client.js';
import type { DbClient } from '#src/lib/db.js';

const THE_ONE_COPY = 1n;

export const bankHolidayCopySchema = z.record(bankHolidayAreaSchema, z.array(bankHolidaySchema));

export function findBankHolidayCopy(db: DbClient) {
  return db.bankHolidayCopy.findUnique({ where: { id: THE_ONE_COPY } });
}

export async function findCopiedBankHolidaysIn(db: DbClient, area: BankHolidayArea): Promise<BankHoliday[]> {
  const copy = await findBankHolidayCopy(db);
  return copy ? bankHolidayCopySchema.parse(copy.bankHolidays)[area] : [];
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
