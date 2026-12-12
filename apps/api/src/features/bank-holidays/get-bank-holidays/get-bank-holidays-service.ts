import type { BankHolidays } from '@rota-ready/shared';
import type { BankHolidayService, BankHolidayVenue } from '#src/features/bank-holidays/bank-holiday-service.js';

export function createGetBankHolidaysService({ bankHolidays }: { bankHolidays: BankHolidayService }) {
  return function getBankHolidays(venue: BankHolidayVenue): Promise<BankHolidays> {
    return bankHolidays.shownTo(venue);
  };
}

export type GetBankHolidaysService = ReturnType<typeof createGetBankHolidaysService>;
