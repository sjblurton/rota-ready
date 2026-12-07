import { Router } from 'express';
import { bankHolidayController } from './bank-holiday-controller.js';
import type { BankHolidayService } from './bank-holiday-service.js';

export function bankHolidayRouter(bankHolidays: BankHolidayService): Router {
  const controller = bankHolidayController(bankHolidays);
  const router = Router();
  router.get('/', controller.getBankHolidays);
  router.put('/', controller.setBankHolidayArea);
  return router;
}
