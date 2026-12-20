import type { BankHolidayArea, BankHolidays } from '@rota-ready/shared';
import type { Db } from '#src/lib/db.js';
import type { BankHolidayService, BankHolidayVenue } from '#src/modules/bank-holidays/bank-holiday-service.js';
import { setBankHolidayArea } from './set-bank-holiday-area-data.js';

type CreateSetBankHolidayAreaServiceArguments = { db: Db; bankHolidays: BankHolidayService };

export function createSetBankHolidayAreaService({ db, bankHolidays }: CreateSetBankHolidayAreaServiceArguments) {
  return async function setArea(venue: BankHolidayVenue, area: BankHolidayArea): Promise<BankHolidays> {
    return bankHolidays.shownTo(await setBankHolidayArea(db, venue.id, area));
  };
}

export type SetBankHolidayAreaService = ReturnType<typeof createSetBankHolidayAreaService>;
