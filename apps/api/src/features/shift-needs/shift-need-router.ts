import { Router } from 'express';
import type { Db } from '#src/lib/db.js';
import { shiftNeedController } from './shift-need-controller.js';
import { createShiftNeedService } from './shift-need-service.js';

export function shiftNeedRouter({ db }: { db: Db }): Router {
  const controller = shiftNeedController(createShiftNeedService({ db }));
  const router = Router();
  router.get('/', controller.listShiftNeeds);
  router.post('/', controller.addShiftNeed);
  router.put('/:shiftNeedId', controller.editShiftNeed);
  router.delete('/:shiftNeedId', controller.removeShiftNeed);
  return router;
}
