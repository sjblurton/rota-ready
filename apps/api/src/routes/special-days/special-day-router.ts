import { endpoint, type EndpointGroup } from '#src/contracts/endpoint.js';
import type { Clock } from '#src/lib/clock.js';
import type { Db } from '#src/lib/db.js';
import type { BankHolidayService } from '#src/modules/bank-holidays/bank-holiday-service.js';
import { addSpecialDayContract } from '#src/routes/special-days/add-special-day/add-special-day-contract.js';
import { addSpecialDayController } from '#src/routes/special-days/add-special-day/add-special-day-controller.js';
import { createAddSpecialDayService } from '#src/routes/special-days/add-special-day/add-special-day-service.js';
import { editSpecialDayContract } from '#src/routes/special-days/edit-special-day/edit-special-day-contract.js';
import { editSpecialDayController } from '#src/routes/special-days/edit-special-day/edit-special-day-controller.js';
import { createEditSpecialDayService } from '#src/routes/special-days/edit-special-day/edit-special-day-service.js';
import { listSpecialDaysContract } from '#src/routes/special-days/list-special-days/list-special-days-contract.js';
import { listSpecialDaysController } from '#src/routes/special-days/list-special-days/list-special-days-controller.js';
import { createListSpecialDaysService } from '#src/routes/special-days/list-special-days/list-special-days-service.js';
import { removeSpecialDayContract } from '#src/routes/special-days/remove-special-day/remove-special-day-contract.js';
import { removeSpecialDayController } from '#src/routes/special-days/remove-special-day/remove-special-day-controller.js';
import { createRemoveSpecialDayService } from '#src/routes/special-days/remove-special-day/remove-special-day-service.js';

type SpecialDayEndpointsArguments = { db: Db; clock: Clock; bankHolidays: BankHolidayService };

export function specialDayEndpoints({ db, clock, bankHolidays }: SpecialDayEndpointsArguments): EndpointGroup {
  return {
    tag: 'Special Days',
    endpoints: [
      endpoint(
        listSpecialDaysContract,
        listSpecialDaysController(createListSpecialDaysService({ db, clock, bankHolidays })),
      ),
      endpoint(addSpecialDayContract, addSpecialDayController(createAddSpecialDayService({ db, clock }))),
      endpoint(editSpecialDayContract, editSpecialDayController(createEditSpecialDayService({ db, clock }))),
      endpoint(removeSpecialDayContract, removeSpecialDayController(createRemoveSpecialDayService({ db, clock }))),
    ],
  };
}
