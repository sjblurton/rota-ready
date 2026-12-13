import { handlerFor, reply } from '#src/contracts/endpoint.js';
import { addSpecialDayContract } from './add-special-day-contract.js';
import type { AddSpecialDayService } from './add-special-day-service.js';

export function addSpecialDayController(addSpecialDay: AddSpecialDayService) {
  return handlerFor(addSpecialDayContract, async ({ venue, body }) => {
    const result = await addSpecialDay(venue, body);
    return result.ok ? reply(result.specialDay) : result;
  });
}
