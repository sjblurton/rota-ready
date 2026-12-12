import { feature } from '@rota-ready/shared';
import { Router } from 'express';
import type { Logger } from 'pino';
import type { AuthConfig } from '#src/lib/auth.js';
import type { AnswerModel } from '#src/lib/answer-model.js';
import type { BankHolidaySource } from '#src/lib/bank-holiday-source.js';
import type { Clock } from '#src/lib/clock.js';
import type { Db } from '#src/lib/db.js';
import type { EmailSender } from '#src/lib/email-sender.js';
import type { AskSettings } from '#src/features/rota/ask-settings.js';
import { createAskService } from '#src/features/rota/ask-service.js';
import { bankHolidayRouter } from '#src/features/bank-holidays/bank-holiday-router.js';
import { createBankHolidayService } from '#src/features/bank-holidays/bank-holiday-service.js';
import { departmentRouter } from '#src/features/departments/department-router.js';
import { openingHoursRouter } from '#src/features/opening-hours/opening-hours-router.js';
import { roleRouter } from '#src/features/roles/role-router.js';
import { shiftNeedRouter } from '#src/features/shift-needs/shift-need-router.js';
import { specialDayRouter } from '#src/features/special-days/special-day-router.js';
import { rotaRouters } from '#src/features/rota/rota-router.js';
import { requireDepartmentOfVenue, withFirstDepartment } from '#src/features/departments/require-department.js';
import { createDepartmentService } from '#src/features/departments/department-service.js';
import { staffMemberRouter } from '#src/features/staff-members/staff-member-router.js';
import { unavailableDateRouters } from '#src/features/unavailable-dates/unavailable-date-router.js';
import { unavailableEveryWeekRouters } from '#src/features/unavailable-every-week/unavailable-every-week-router.js';
import { withUser } from '#src/features/users/require-user.js';
import { createVenueController } from '#src/features/venues/create-venue/create-venue-controller.js';
import { createCreateVenueService } from '#src/features/venues/create-venue/create-venue-service.js';
import { getVenueController } from '#src/features/venues/get-venue/get-venue-controller.js';
import { createGetVenueService } from '#src/features/venues/get-venue/get-venue-service.js';
import { listVenuesController } from '#src/features/venues/list-venues/list-venues-controller.js';
import { createListVenuesService } from '#src/features/venues/list-venues/list-venues-service.js';
import { renameVenueController } from '#src/features/venues/rename-venue/rename-venue-controller.js';
import { createRenameVenueService } from '#src/features/venues/rename-venue/rename-venue-service.js';
import { requirePlanFeature } from './require-plan-feature.js';
import { requireVenueMember } from './require-venue-member.js';
import { createVenueService } from './venue-service.js';

interface VenueRouterDependencies {
  db: Db;
  clock: Clock;
  authConfig: AuthConfig;
  staffLinkKey: Buffer;
  emailSender: EmailSender;
  webUrl: string;
  logger: Logger;
  answerModel: AnswerModel | null;
  askSettings: AskSettings;
  bankHolidaySource: BankHolidaySource;
}

export function venueRouter(dependencies: VenueRouterDependencies): Router {
  const { db, clock, authConfig, staffLinkKey, answerModel, askSettings, bankHolidaySource, logger } = dependencies;
  const bankHolidays = createBankHolidayService({ db, clock, source: bankHolidaySource, logger });
  const asks = createAskService({ db, answerModel, clock, askSettings });
  const venues = createVenueService({ db });
  const router = Router();
  router.post(
    '/',
    withUser(authConfig, db, createVenueController(createCreateVenueService({ db }), asks.isAvailableFor)),
  );
  router.get('/', withUser(authConfig, db, listVenuesController(createListVenuesService({ db }), asks.isAvailableFor)));

  const venue = Router();
  venue.get('/', getVenueController(createGetVenueService(), asks.isAvailableFor));
  venue.patch('/', renameVenueController(createRenameVenueService({ db }), asks.isAvailableFor));
  const departments = createDepartmentService({ db });
  venue.use(
    '/departments/:departmentId/opening-hours',
    requireDepartmentOfVenue(departments),
    openingHoursRouter({ db, clock }),
  );
  venue.use(
    '/departments/:departmentId/shift-needs',
    requirePlanFeature(feature.shift_needs),
    requireDepartmentOfVenue(departments),
    shiftNeedRouter({ db }),
  );
  venue.use('/departments', departmentRouter({ db, clock }));
  venue.use('/roles', roleRouter({ db, clock }));
  venue.use('/special-days', specialDayRouter({ db, clock }));
  venue.use('/bank-holidays', bankHolidayRouter({ db, bankHolidays }));
  const unavailableDates = unavailableDateRouters({ db, clock });
  venue.use('/unavailable-dates', unavailableDates.ofVenue);
  venue.use('/staff-members/:staffMemberId/unavailable-dates', unavailableDates.ofStaffMember);
  const unavailableEveryWeek = unavailableEveryWeekRouters({ db, clock });
  venue.use('/unavailable-every-week', unavailableEveryWeek.ofVenue);
  venue.use('/staff-members/:staffMemberId/unavailable-every-week', unavailableEveryWeek.ofStaffMember);
  venue.use('/staff-members', staffMemberRouter({ db, clock, staffLinkKey }));
  const { weekOfVenue, rotaOfDepartment } = rotaRouters({ ...dependencies, asks, bankHolidays });
  venue.use('/departments/:departmentId/rotas', requireDepartmentOfVenue(departments), rotaOfDepartment);
  venue.use('/rotas', weekOfVenue);
  venue.use('/rotas', withFirstDepartment(departments), rotaOfDepartment);

  router.use('/:venueId', requireVenueMember(authConfig, db, venues), venue);
  return router;
}
