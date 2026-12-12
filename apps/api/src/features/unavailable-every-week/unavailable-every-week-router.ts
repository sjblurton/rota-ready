import { Router } from 'express';
import type { Clock } from '#src/lib/clock.js';
import type { Db } from '#src/lib/db.js';
import { addUnavailableEveryWeekController } from '#src/features/unavailable-every-week/add-unavailable-every-week/add-unavailable-every-week-controller.js';
import { createAddUnavailableEveryWeekService } from '#src/features/unavailable-every-week/add-unavailable-every-week/add-unavailable-every-week-service.js';
import { listUnavailableEveryWeekController } from '#src/features/unavailable-every-week/list-unavailable-every-week/list-unavailable-every-week-controller.js';
import { createListUnavailableEveryWeekService } from '#src/features/unavailable-every-week/list-unavailable-every-week/list-unavailable-every-week-service.js';
import { removeUnavailableEveryWeekController } from '#src/features/unavailable-every-week/remove-unavailable-every-week/remove-unavailable-every-week-controller.js';
import { createRemoveUnavailableEveryWeekService } from '#src/features/unavailable-every-week/remove-unavailable-every-week/remove-unavailable-every-week-service.js';

export function unavailableEveryWeekRouters({ db, clock }: { db: Db; clock: Clock }) {
  const ofVenue = Router();
  ofVenue.get('/', listUnavailableEveryWeekController(createListUnavailableEveryWeekService({ db })));
  const ofStaffMember = Router({ mergeParams: true });
  ofStaffMember.post('/', addUnavailableEveryWeekController(createAddUnavailableEveryWeekService({ db, clock })));
  ofStaffMember.delete(
    '/:unavailableEveryWeekId',
    removeUnavailableEveryWeekController(createRemoveUnavailableEveryWeekService({ db })),
  );
  return { ofVenue, ofStaffMember };
}
