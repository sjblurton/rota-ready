import { Router } from 'express';
import type { Db } from '#src/lib/db.js';
import { getBankHolidaysController } from '#src/features/bank-holidays/get-bank-holidays/get-bank-holidays-controller.js';
import { createGetBankHolidaysService } from '#src/features/bank-holidays/get-bank-holidays/get-bank-holidays-service.js';
import { setBankHolidayAreaController } from '#src/features/bank-holidays/set-bank-holiday-area/set-bank-holiday-area-controller.js';
import { createSetBankHolidayAreaService } from '#src/features/bank-holidays/set-bank-holiday-area/set-bank-holiday-area-service.js';
import type { BankHolidayService } from './bank-holiday-service.js';

export function bankHolidayRouter({ db, bankHolidays }: { db: Db; bankHolidays: BankHolidayService }): Router {
  const router = Router();
  router.get('/', getBankHolidaysController(createGetBankHolidaysService({ bankHolidays })));
  router.put('/', setBankHolidayAreaController(createSetBankHolidayAreaService({ db, bankHolidays })));
  return router;
}
