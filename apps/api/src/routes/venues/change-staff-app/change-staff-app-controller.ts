import { memberRole } from '@rota-ready/shared';
import { handlerFor, reply } from '#src/contracts/endpoint.js';
import { toVenue, type VenueFeatures } from '#src/modules/venues/venue-response.js';
import { changeStaffAppContract } from './change-staff-app-contract.js';
import type { ChangeStaffAppService } from './change-staff-app-service.js';

export function changeStaffAppController(changeStaffApp: ChangeStaffAppService, features: VenueFeatures) {
  return handlerFor(changeStaffAppContract, async ({ venue, body }) =>
    reply(toVenue(await changeStaffApp(venue, body), features, memberRole.owner)),
  );
}
