import { Router } from 'express';
import type { Clock } from '#src/lib/clock.js';
import type { Db } from '#src/lib/db.js';
import { specialDayController } from './special-day-controller.js';
import { createSpecialDayService } from './special-day-service.js';

export function specialDayRouter({ db, clock }: { db: Db; clock: Clock }): Router {
  const controller = specialDayController(createSpecialDayService({ db, clock }));
  const router = Router();
  router.get('/', controller.listSpecialDays);
  router.post('/', controller.addSpecialDay);
  router.put('/:specialDayId', controller.editSpecialDay);
  router.delete('/:specialDayId', controller.removeSpecialDay);
  return router;
}
