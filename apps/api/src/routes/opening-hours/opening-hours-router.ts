import { endpoint, type EndpointGroup } from '#src/contracts/endpoint.js';
import type { Clock } from '#src/lib/clock.js';
import type { Db } from '#src/lib/db.js';
import { getOpeningHoursContract } from '#src/routes/opening-hours/get-opening-hours/get-opening-hours-contract.js';
import { getOpeningHoursController } from '#src/routes/opening-hours/get-opening-hours/get-opening-hours-controller.js';
import { createGetOpeningHoursService } from '#src/routes/opening-hours/get-opening-hours/get-opening-hours-service.js';
import { setOpeningHoursContract } from '#src/routes/opening-hours/set-opening-hours/set-opening-hours-contract.js';
import { setOpeningHoursController } from '#src/routes/opening-hours/set-opening-hours/set-opening-hours-controller.js';
import { createSetOpeningHoursService } from '#src/routes/opening-hours/set-opening-hours/set-opening-hours-service.js';

type OpeningHoursEndpointsArguments = { db: Db; clock: Clock };

export function openingHoursEndpoints({ db, clock }: OpeningHoursEndpointsArguments): EndpointGroup {
  return {
    tag: 'Opening Hours',
    endpoints: [
      endpoint(getOpeningHoursContract, getOpeningHoursController(createGetOpeningHoursService({ db }))),
      endpoint(setOpeningHoursContract, setOpeningHoursController(createSetOpeningHoursService({ db, clock }))),
    ],
  };
}
