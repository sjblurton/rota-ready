import { endpoint, type EndpointGroup } from '#src/contracts/endpoint.js';
import type { Db } from '#src/lib/db.js';
import { getBankHolidaysContract } from '#src/features/bank-holidays/get-bank-holidays/get-bank-holidays-contract.js';
import { getBankHolidaysController } from '#src/features/bank-holidays/get-bank-holidays/get-bank-holidays-controller.js';
import { createGetBankHolidaysService } from '#src/features/bank-holidays/get-bank-holidays/get-bank-holidays-service.js';
import { setBankHolidayAreaContract } from '#src/features/bank-holidays/set-bank-holiday-area/set-bank-holiday-area-contract.js';
import { setBankHolidayAreaController } from '#src/features/bank-holidays/set-bank-holiday-area/set-bank-holiday-area-controller.js';
import { createSetBankHolidayAreaService } from '#src/features/bank-holidays/set-bank-holiday-area/set-bank-holiday-area-service.js';
import type { BankHolidayService } from './bank-holiday-service.js';

export function bankHolidayEndpoints({
  db,
  bankHolidays,
}: {
  db: Db;
  bankHolidays: BankHolidayService;
}): EndpointGroup {
  return {
    tag: 'Bank Holidays',
    endpoints: [
      endpoint(getBankHolidaysContract, getBankHolidaysController(createGetBankHolidaysService({ bankHolidays }))),
      endpoint(
        setBankHolidayAreaContract,
        setBankHolidayAreaController(createSetBankHolidayAreaService({ db, bankHolidays })),
      ),
    ],
  };
}
