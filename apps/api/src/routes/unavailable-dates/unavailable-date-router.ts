import { endpoint, type EndpointGroup } from '#src/contracts/endpoint.js';
import type { Clock } from '#src/lib/clock.js';
import type { Db } from '#src/lib/db.js';
import { addUnavailableDateContract } from '#src/routes/unavailable-dates/add-unavailable-date/add-unavailable-date-contract.js';
import { addUnavailableDateController } from '#src/routes/unavailable-dates/add-unavailable-date/add-unavailable-date-controller.js';
import { createAddUnavailableDateService } from '#src/routes/unavailable-dates/add-unavailable-date/add-unavailable-date-service.js';
import { listUnavailableDatesContract } from '#src/routes/unavailable-dates/list-unavailable-dates/list-unavailable-dates-contract.js';
import { listUnavailableDatesController } from '#src/routes/unavailable-dates/list-unavailable-dates/list-unavailable-dates-controller.js';
import { createListUnavailableDatesService } from '#src/routes/unavailable-dates/list-unavailable-dates/list-unavailable-dates-service.js';
import { removeUnavailableDateContract } from '#src/routes/unavailable-dates/remove-unavailable-date/remove-unavailable-date-contract.js';
import { removeUnavailableDateController } from '#src/routes/unavailable-dates/remove-unavailable-date/remove-unavailable-date-controller.js';
import { createRemoveUnavailableDateService } from '#src/routes/unavailable-dates/remove-unavailable-date/remove-unavailable-date-service.js';

type UnavailableDateEndpointsArguments = { db: Db; clock: Clock };

export function unavailableDateEndpoints({ db, clock }: UnavailableDateEndpointsArguments): EndpointGroup {
  return {
    tag: 'Unavailable Dates',
    endpoints: [
      endpoint(listUnavailableDatesContract, listUnavailableDatesController(createListUnavailableDatesService({ db }))),
      endpoint(
        addUnavailableDateContract,
        addUnavailableDateController(createAddUnavailableDateService({ db, clock })),
      ),
      endpoint(
        removeUnavailableDateContract,
        removeUnavailableDateController(createRemoveUnavailableDateService({ db })),
      ),
    ],
  };
}
