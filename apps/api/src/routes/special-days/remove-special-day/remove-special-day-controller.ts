import { handlerFor } from '#src/contracts/endpoint.js';
import { removeSpecialDayContract } from './remove-special-day-contract.js';
import type { RemoveSpecialDayService } from './remove-special-day-service.js';

export function removeSpecialDayController(removeSpecialDay: RemoveSpecialDayService) {
  return handlerFor(removeSpecialDayContract, ({ venue, params }) =>
    removeSpecialDay({ id: params.specialDayId, venue }),
  );
}
