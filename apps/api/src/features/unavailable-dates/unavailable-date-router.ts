import { endpoint, type EndpointGroup } from '#src/contracts/endpoint.js';
import type { Clock } from '#src/lib/clock.js';
import type { Db } from '#src/lib/db.js';
import { addUnavailableDateContract } from '#src/features/unavailable-dates/add-unavailable-date/add-unavailable-date-contract.js';
import { addUnavailableDateController } from '#src/features/unavailable-dates/add-unavailable-date/add-unavailable-date-controller.js';
import { createAddUnavailableDateService } from '#src/features/unavailable-dates/add-unavailable-date/add-unavailable-date-service.js';
import { listUnavailableDatesContract } from '#src/features/unavailable-dates/list-unavailable-dates/list-unavailable-dates-contract.js';
import { listUnavailableDatesController } from '#src/features/unavailable-dates/list-unavailable-dates/list-unavailable-dates-controller.js';
import { createListUnavailableDatesService } from '#src/features/unavailable-dates/list-unavailable-dates/list-unavailable-dates-service.js';
import { removeUnavailableDateContract } from '#src/features/unavailable-dates/remove-unavailable-date/remove-unavailable-date-contract.js';
import { removeUnavailableDateController } from '#src/features/unavailable-dates/remove-unavailable-date/remove-unavailable-date-controller.js';
import { createRemoveUnavailableDateService } from '#src/features/unavailable-dates/remove-unavailable-date/remove-unavailable-date-service.js';

export function unavailableDateEndpoints({ db, clock }: { db: Db; clock: Clock }): EndpointGroup {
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
