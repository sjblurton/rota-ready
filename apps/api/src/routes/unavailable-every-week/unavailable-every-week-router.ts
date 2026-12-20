import { endpoint, type EndpointGroup } from '#src/contracts/endpoint.js';
import type { Clock } from '#src/lib/clock.js';
import type { Db } from '#src/lib/db.js';
import { addUnavailableEveryWeekContract } from '#src/routes/unavailable-every-week/add-unavailable-every-week/add-unavailable-every-week-contract.js';
import { addUnavailableEveryWeekController } from '#src/routes/unavailable-every-week/add-unavailable-every-week/add-unavailable-every-week-controller.js';
import { createAddUnavailableEveryWeekService } from '#src/routes/unavailable-every-week/add-unavailable-every-week/add-unavailable-every-week-service.js';
import { listUnavailableEveryWeekContract } from '#src/routes/unavailable-every-week/list-unavailable-every-week/list-unavailable-every-week-contract.js';
import { listUnavailableEveryWeekController } from '#src/routes/unavailable-every-week/list-unavailable-every-week/list-unavailable-every-week-controller.js';
import { createListUnavailableEveryWeekService } from '#src/routes/unavailable-every-week/list-unavailable-every-week/list-unavailable-every-week-service.js';
import { removeUnavailableEveryWeekContract } from '#src/routes/unavailable-every-week/remove-unavailable-every-week/remove-unavailable-every-week-contract.js';
import { removeUnavailableEveryWeekController } from '#src/routes/unavailable-every-week/remove-unavailable-every-week/remove-unavailable-every-week-controller.js';
import { createRemoveUnavailableEveryWeekService } from '#src/routes/unavailable-every-week/remove-unavailable-every-week/remove-unavailable-every-week-service.js';

type UnavailableEveryWeekEndpointsArguments = { db: Db; clock: Clock };

export function unavailableEveryWeekEndpoints({ db, clock }: UnavailableEveryWeekEndpointsArguments): EndpointGroup {
  return {
    tag: 'Unavailable Every Week',
    endpoints: [
      endpoint(
        listUnavailableEveryWeekContract,
        listUnavailableEveryWeekController(createListUnavailableEveryWeekService({ db })),
      ),
      endpoint(
        addUnavailableEveryWeekContract,
        addUnavailableEveryWeekController(createAddUnavailableEveryWeekService({ db, clock })),
      ),
      endpoint(
        removeUnavailableEveryWeekContract,
        removeUnavailableEveryWeekController(createRemoveUnavailableEveryWeekService({ db })),
      ),
    ],
  };
}
