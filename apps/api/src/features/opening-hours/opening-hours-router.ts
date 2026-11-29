import { Router } from 'express';
import type { Clock } from '#src/lib/clock.js';
import type { Db } from '#src/lib/db.js';
import { openingHoursController } from './opening-hours-controller.js';
import { createOpeningHoursService } from './opening-hours-service.js';

export function openingHoursRouter({ db, clock }: { db: Db; clock: Clock }): Router {
  const controller = openingHoursController(createOpeningHoursService({ db, clock }));
  const router = Router();
  router.get('/', controller.getOpeningHours);
  router.put('/', controller.setOpeningHours);
  return router;
}
