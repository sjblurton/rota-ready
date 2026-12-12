import { Router } from 'express';
import type { Db } from '#src/lib/db.js';
import { addShiftNeedController } from '#src/features/shift-needs/add-shift-need/add-shift-need-controller.js';
import { createAddShiftNeedService } from '#src/features/shift-needs/add-shift-need/add-shift-need-service.js';
import { editShiftNeedController } from '#src/features/shift-needs/edit-shift-need/edit-shift-need-controller.js';
import { createEditShiftNeedService } from '#src/features/shift-needs/edit-shift-need/edit-shift-need-service.js';
import { listShiftNeedsController } from '#src/features/shift-needs/list-shift-needs/list-shift-needs-controller.js';
import { createListShiftNeedsService } from '#src/features/shift-needs/list-shift-needs/list-shift-needs-service.js';
import { removeShiftNeedController } from '#src/features/shift-needs/remove-shift-need/remove-shift-need-controller.js';
import { createRemoveShiftNeedService } from '#src/features/shift-needs/remove-shift-need/remove-shift-need-service.js';

export function shiftNeedRouter({ db }: { db: Db }): Router {
  const router = Router();
  router.get('/', listShiftNeedsController(createListShiftNeedsService({ db })));
  router.post('/', addShiftNeedController(createAddShiftNeedService({ db })));
  router.put('/:shiftNeedId', editShiftNeedController(createEditShiftNeedService({ db })));
  router.delete('/:shiftNeedId', removeShiftNeedController(createRemoveShiftNeedService({ db })));
  return router;
}
