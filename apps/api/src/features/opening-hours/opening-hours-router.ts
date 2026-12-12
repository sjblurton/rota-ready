import { Router } from 'express';
import type { Clock } from '#src/lib/clock.js';
import type { Db } from '#src/lib/db.js';
import { getOpeningHoursController } from '#src/features/opening-hours/get-opening-hours/get-opening-hours-controller.js';
import { createGetOpeningHoursService } from '#src/features/opening-hours/get-opening-hours/get-opening-hours-service.js';
import { setOpeningHoursController } from '#src/features/opening-hours/set-opening-hours/set-opening-hours-controller.js';
import { createSetOpeningHoursService } from '#src/features/opening-hours/set-opening-hours/set-opening-hours-service.js';

export function openingHoursRouter({ db, clock }: { db: Db; clock: Clock }): Router {
  const router = Router();
  router.get('/', getOpeningHoursController(createGetOpeningHoursService({ db })));
  router.put('/', setOpeningHoursController(createSetOpeningHoursService({ db, clock })));
  return router;
}
