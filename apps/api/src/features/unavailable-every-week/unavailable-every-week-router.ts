import { Router } from 'express';
import type { Clock } from '#src/lib/clock.js';
import type { Db } from '#src/lib/db.js';
import { unavailableEveryWeekController } from './unavailable-every-week-controller.js';
import { createUnavailableEveryWeekService } from './unavailable-every-week-service.js';

export function unavailableEveryWeekRouters({ db, clock }: { db: Db; clock: Clock }) {
  const controller = unavailableEveryWeekController(createUnavailableEveryWeekService({ db, clock }));
  const ofVenue = Router();
  ofVenue.get('/', controller.listUnavailableEveryWeek);
  const ofStaffMember = Router({ mergeParams: true });
  ofStaffMember.post('/', controller.addUnavailableEveryWeek);
  ofStaffMember.delete('/:unavailableEveryWeekId', controller.removeUnavailableEveryWeek);
  return { ofVenue, ofStaffMember };
}
