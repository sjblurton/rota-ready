import { endpoint, type EndpointGroup } from '#src/contracts/endpoint.js';
import type { Db } from '#src/lib/db.js';
import { changeStaffAppContract } from '#src/routes/venues/change-staff-app/change-staff-app-contract.js';
import { changeStaffAppController } from '#src/routes/venues/change-staff-app/change-staff-app-controller.js';
import { createChangeStaffAppService } from '#src/routes/venues/change-staff-app/change-staff-app-service.js';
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
import type { VenueFeatures } from '#src/modules/venues/venue-response.js';

type VenueEndpointsArguments = { db: Db; features: VenueFeatures };

export function venueEndpoints({ db, features }: VenueEndpointsArguments): EndpointGroup {
  return {
    tag: 'Venues',
    endpoints: [
      endpoint(listVenuesContract, listVenuesController(createListVenuesService({ db }), features)),
      endpoint(createVenueContract, createVenueController(createCreateVenueService({ db }), features)),
      endpoint(getVenueContract, getVenueController(createGetVenueService(), features)),
      endpoint(renameVenueContract, renameVenueController(createRenameVenueService({ db }), features)),
      endpoint(changeStaffAppContract, changeStaffAppController(createChangeStaffAppService({ db }), features)),
    ],
  };
}
