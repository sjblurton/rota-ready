import { Router } from 'express';
import type { Db } from '#src/lib/db.js';
import { openingHoursController } from './opening-hours-controller.js';
import { createOpeningHoursService } from './opening-hours-service.js';

export function openingHoursRouter({ db }: { db: Db }): Router {
  const controller = openingHoursController(createOpeningHoursService({ db }));
  const router = Router();
  router.get('/', controller.getOpeningHours);
  router.put('/', controller.setOpeningHours);
  return router;
}
