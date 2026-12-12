import { Router } from 'express';
import type { Clock } from '#src/lib/clock.js';
import type { Db } from '#src/lib/db.js';
import { addSpecialDayController } from '#src/features/special-days/add-special-day/add-special-day-controller.js';
import { createAddSpecialDayService } from '#src/features/special-days/add-special-day/add-special-day-service.js';
import { editSpecialDayController } from '#src/features/special-days/edit-special-day/edit-special-day-controller.js';
import { createEditSpecialDayService } from '#src/features/special-days/edit-special-day/edit-special-day-service.js';
import { listSpecialDaysController } from '#src/features/special-days/list-special-days/list-special-days-controller.js';
import { createListSpecialDaysService } from '#src/features/special-days/list-special-days/list-special-days-service.js';
import { removeSpecialDayController } from '#src/features/special-days/remove-special-day/remove-special-day-controller.js';
import { createRemoveSpecialDayService } from '#src/features/special-days/remove-special-day/remove-special-day-service.js';

export function specialDayRouter({ db, clock }: { db: Db; clock: Clock }): Router {
  const router = Router();
  router.get('/', listSpecialDaysController(createListSpecialDaysService({ db, clock })));
  router.post('/', addSpecialDayController(createAddSpecialDayService({ db, clock })));
  router.put('/:specialDayId', editSpecialDayController(createEditSpecialDayService({ db, clock })));
  router.delete('/:specialDayId', removeSpecialDayController(createRemoveSpecialDayService({ db, clock })));
  return router;
}
