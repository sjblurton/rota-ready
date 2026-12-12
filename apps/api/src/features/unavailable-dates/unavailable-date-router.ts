import { Router } from 'express';
import type { Clock } from '#src/lib/clock.js';
import type { Db } from '#src/lib/db.js';
import { addUnavailableDateController } from '#src/features/unavailable-dates/add-unavailable-date/add-unavailable-date-controller.js';
import { createAddUnavailableDateService } from '#src/features/unavailable-dates/add-unavailable-date/add-unavailable-date-service.js';
import { listUnavailableDatesController } from '#src/features/unavailable-dates/list-unavailable-dates/list-unavailable-dates-controller.js';
import { createListUnavailableDatesService } from '#src/features/unavailable-dates/list-unavailable-dates/list-unavailable-dates-service.js';
import { removeUnavailableDateController } from '#src/features/unavailable-dates/remove-unavailable-date/remove-unavailable-date-controller.js';
import { createRemoveUnavailableDateService } from '#src/features/unavailable-dates/remove-unavailable-date/remove-unavailable-date-service.js';

export function unavailableDateRouters({ db, clock }: { db: Db; clock: Clock }) {
  const ofVenue = Router();
  ofVenue.get('/', listUnavailableDatesController(createListUnavailableDatesService({ db })));
  const ofStaffMember = Router({ mergeParams: true });
  ofStaffMember.post('/', addUnavailableDateController(createAddUnavailableDateService({ db, clock })));
  ofStaffMember.delete(
    '/:unavailableDateId',
    removeUnavailableDateController(createRemoveUnavailableDateService({ db })),
  );
  return { ofVenue, ofStaffMember };
}
