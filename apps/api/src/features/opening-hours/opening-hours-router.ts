import { endpoint, type EndpointGroup } from '#src/contracts/endpoint.js';
import type { Clock } from '#src/lib/clock.js';
import type { Db } from '#src/lib/db.js';
import { createDepartmentService } from '#src/features/departments/department-service.js';
import { getOpeningHoursContract } from '#src/features/opening-hours/get-opening-hours/get-opening-hours-contract.js';
import { getOpeningHoursController } from '#src/features/opening-hours/get-opening-hours/get-opening-hours-controller.js';
import { createGetOpeningHoursService } from '#src/features/opening-hours/get-opening-hours/get-opening-hours-service.js';
import { setOpeningHoursContract } from '#src/features/opening-hours/set-opening-hours/set-opening-hours-contract.js';
import { setOpeningHoursController } from '#src/features/opening-hours/set-opening-hours/set-opening-hours-controller.js';
import { createSetOpeningHoursService } from '#src/features/opening-hours/set-opening-hours/set-opening-hours-service.js';

export function openingHoursEndpoints({ db, clock }: { db: Db; clock: Clock }): EndpointGroup {
  const departments = createDepartmentService({ db });
  return {
    tag: 'Opening Hours',
    endpoints: [
      endpoint(getOpeningHoursContract, getOpeningHoursController(createGetOpeningHoursService({ db }), departments)),
      endpoint(
        setOpeningHoursContract,
        setOpeningHoursController(createSetOpeningHoursService({ db, clock }), departments),
      ),
    ],
  };
}
