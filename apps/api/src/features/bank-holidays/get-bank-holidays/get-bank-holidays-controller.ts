import { handlerFor, reply } from '#src/contracts/endpoint.js';
import { getBankHolidaysContract } from './get-bank-holidays-contract.js';
import type { GetBankHolidaysService } from './get-bank-holidays-service.js';

export function getBankHolidaysController(getBankHolidays: GetBankHolidaysService) {
  return handlerFor(getBankHolidaysContract, async ({ venue }) => reply(await getBankHolidays(venue)));
}
