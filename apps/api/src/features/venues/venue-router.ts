import { Router } from 'express';
import type { Logger } from 'pino';
import { endpoint, type EndpointGroup } from '#src/contracts/endpoint.js';
import type { AuthConfig } from '#src/lib/auth.js';
import type { Clock } from '#src/lib/clock.js';
import type { Db } from '#src/lib/db.js';
import type { EmailSender } from '#src/lib/email-sender.js';
import type { AskSettings } from '#src/features/rota/ask-settings.js';
import type { AskService } from '#src/features/rota/ask-service.js';
import type { BankHolidayService } from '#src/features/bank-holidays/bank-holiday-service.js';
import { departmentRouter } from '#src/features/departments/department-router.js';
import { specialDayRouter } from '#src/features/special-days/special-day-router.js';
import { rotaRouters } from '#src/features/rota/rota-router.js';
import { requireDepartmentOfVenue, withFirstDepartment } from '#src/features/departments/require-department.js';
import { createDepartmentService } from '#src/features/departments/department-service.js';
import { staffMemberRouter } from '#src/features/staff-members/staff-member-router.js';
import { createVenueContract } from '#src/features/venues/create-venue/create-venue-contract.js';
import { createVenueController } from '#src/features/venues/create-venue/create-venue-controller.js';
import { createCreateVenueService } from '#src/features/venues/create-venue/create-venue-service.js';
import { getVenueContract } from '#src/features/venues/get-venue/get-venue-contract.js';
import { getVenueController } from '#src/features/venues/get-venue/get-venue-controller.js';
import { createGetVenueService } from '#src/features/venues/get-venue/get-venue-service.js';
import { listVenuesContract } from '#src/features/venues/list-venues/list-venues-contract.js';
import { listVenuesController } from '#src/features/venues/list-venues/list-venues-controller.js';
import { createListVenuesService } from '#src/features/venues/list-venues/list-venues-service.js';
import { renameVenueContract } from '#src/features/venues/rename-venue/rename-venue-contract.js';
import { renameVenueController } from '#src/features/venues/rename-venue/rename-venue-controller.js';
import { createRenameVenueService } from '#src/features/venues/rename-venue/rename-venue-service.js';
import { requireVenueMember } from './require-venue-member.js';
import type { CanAskAboutThisWeek } from './venue-response.js';
import { createVenueService } from './venue-service.js';

export function venueEndpoints({
  db,
  canAskAboutThisWeek,
}: {
  db: Db;
  canAskAboutThisWeek: CanAskAboutThisWeek;
}): EndpointGroup {
  return {
    tag: 'Venues',
    endpoints: [
      endpoint(listVenuesContract, listVenuesController(createListVenuesService({ db }), canAskAboutThisWeek)),
      endpoint(createVenueContract, createVenueController(createCreateVenueService({ db }), canAskAboutThisWeek)),
      endpoint(getVenueContract, getVenueController(createGetVenueService(), canAskAboutThisWeek)),
      endpoint(renameVenueContract, renameVenueController(createRenameVenueService({ db }), canAskAboutThisWeek)),
    ],
  };
}

interface VenueRouterDependencies {
  db: Db;
  clock: Clock;
  authConfig: AuthConfig;
  staffLinkKey: Buffer;
  emailSender: EmailSender;
  webUrl: string;
  logger: Logger;
  askSettings: AskSettings;
  asks: AskService;
  bankHolidays: BankHolidayService;
}

export function venueRouter(dependencies: VenueRouterDependencies): Router {
  const { db, clock, authConfig, staffLinkKey } = dependencies;
  const venues = createVenueService({ db });
  const router = Router();

  const venue = Router();
  const departments = createDepartmentService({ db });
  venue.use('/departments', departmentRouter({ db, clock }));
  venue.use('/special-days', specialDayRouter({ db, clock }));
  venue.use('/staff-members', staffMemberRouter({ db, clock, staffLinkKey }));
  const { weekOfVenue, rotaOfDepartment } = rotaRouters(dependencies);
  venue.use('/departments/:departmentId/rotas', requireDepartmentOfVenue(departments), rotaOfDepartment);
  venue.use('/rotas', weekOfVenue);
  venue.use('/rotas', withFirstDepartment(departments), rotaOfDepartment);

  router.use('/:venueId', requireVenueMember(authConfig, db, venues), venue);
  return router;
}
