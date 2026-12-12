import { Router } from 'express';
import type { Clock } from '#src/lib/clock.js';
import type { Db } from '#src/lib/db.js';
import { getStaffLinkPageController } from '#src/features/staff-links/get-staff-link-page/get-staff-link-page-controller.js';
import { createGetStaffLinkPageService } from '#src/features/staff-links/get-staff-link-page/get-staff-link-page-service.js';
import { respondToShiftController } from '#src/features/staff-links/respond-to-shift/respond-to-shift-controller.js';
import { createRespondToShiftService } from '#src/features/staff-links/respond-to-shift/respond-to-shift-service.js';
import { createStaffLinkService } from './staff-link-service.js';

export function staffLinkRouter({ db, clock }: { db: Db; clock: Clock }): Router {
  const staffLinks = createStaffLinkService({ db });
  const router = Router();
  router.get('/:token', getStaffLinkPageController(staffLinks, createGetStaffLinkPageService({ db, clock }), clock));
  router.put(
    '/:token/shifts/:shiftId/response',
    respondToShiftController(staffLinks, createRespondToShiftService({ db, clock }), clock),
  );
  return router;
}
