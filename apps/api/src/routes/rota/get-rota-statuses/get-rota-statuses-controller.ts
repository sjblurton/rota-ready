import { handlerFor, reply } from '#src/contracts/endpoint.js';
import { getRotaStatusesContract } from './get-rota-statuses-contract.js';
import type { GetRotaStatusesService } from './get-rota-statuses-service.js';

export function getRotaStatusesController(getRotaStatuses: GetRotaStatusesService) {
  return handlerFor(getRotaStatusesContract, async ({ venue, params }) =>
    reply(await getRotaStatuses(venue, params.weekStart)),
  );
}
