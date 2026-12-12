import { handlerFor, reply } from '#src/contracts/endpoint.js';
import { setBankHolidayAreaContract } from './set-bank-holiday-area-contract.js';
import type { SetBankHolidayAreaService } from './set-bank-holiday-area-service.js';

export function setBankHolidayAreaController(setArea: SetBankHolidayAreaService) {
  return handlerFor(setBankHolidayAreaContract, async ({ venue, body }) => reply(await setArea(venue, body.area)));
}
