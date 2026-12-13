import { Router } from 'express';
import { endpoint, type EndpointGroup } from '#src/contracts/endpoint.js';
import type { AuthConfig } from '#src/lib/auth.js';
import type { Clock } from '#src/lib/clock.js';
import type { Db } from '#src/lib/db.js';
import type { AskSettings } from '#src/routes/rota/ask-settings.js';
import type { AnswerModel } from '#src/lib/answer-model.js';
import { askRouter } from '#src/routes/rota/rota-router.js';
import { createVenueContract } from '#src/routes/venues/create-venue/create-venue-contract.js';
import { createVenueController } from '#src/routes/venues/create-venue/create-venue-controller.js';
import { createCreateVenueService } from '#src/routes/venues/create-venue/create-venue-service.js';
import { getVenueContract } from '#src/routes/venues/get-venue/get-venue-contract.js';
import { getVenueController } from '#src/routes/venues/get-venue/get-venue-controller.js';
import { createGetVenueService } from '#src/routes/venues/get-venue/get-venue-service.js';
import { listVenuesContract } from '#src/routes/venues/list-venues/list-venues-contract.js';
import { listVenuesController } from '#src/routes/venues/list-venues/list-venues-controller.js';
import { createListVenuesService } from '#src/routes/venues/list-venues/list-venues-service.js';
import { renameVenueContract } from '#src/routes/venues/rename-venue/rename-venue-contract.js';
import { renameVenueController } from '#src/routes/venues/rename-venue/rename-venue-controller.js';
import { createRenameVenueService } from '#src/routes/venues/rename-venue/rename-venue-service.js';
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
  askSettings: AskSettings;
  answerModel: AnswerModel | null;
}

export function venueRouter(dependencies: VenueRouterDependencies): Router {
  const { db, authConfig } = dependencies;
  const venues = createVenueService({ db });
  const router = Router();

  const venue = Router();
  venue.use('/rotas', askRouter(dependencies));

  router.use('/:venueId', requireVenueMember(authConfig, db, venues), venue);
  return router;
}
