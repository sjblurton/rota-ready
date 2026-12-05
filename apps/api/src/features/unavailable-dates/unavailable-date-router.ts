import { Router } from 'express';
import type { Db } from '#src/lib/db.js';
import { unavailableDateController } from './unavailable-date-controller.js';
import { createUnavailableDateService } from './unavailable-date-service.js';

export function unavailableDateRouters({ db }: { db: Db }) {
  const controller = unavailableDateController(createUnavailableDateService({ db }));
  const ofVenue = Router();
  ofVenue.get('/', controller.listUnavailableDates);
  const ofStaffMember = Router({ mergeParams: true });
  ofStaffMember.post('/', controller.addUnavailableDate);
  ofStaffMember.delete('/:unavailableDateId', controller.removeUnavailableDate);
  return { ofVenue, ofStaffMember };
}
