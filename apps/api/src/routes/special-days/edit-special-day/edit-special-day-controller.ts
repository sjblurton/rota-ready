import { handlerFor, reply } from '#src/contracts/endpoint.js';
import { editSpecialDayContract } from './edit-special-day-contract.js';
import type { EditSpecialDayService } from './edit-special-day-service.js';

export function editSpecialDayController(editSpecialDay: EditSpecialDayService) {
  return handlerFor(editSpecialDayContract, async ({ venue, params, body }) => {
    const result = await editSpecialDay({ id: params.specialDayId, venue }, body);
    return result.ok ? reply(result.specialDay) : result;
  });
}
