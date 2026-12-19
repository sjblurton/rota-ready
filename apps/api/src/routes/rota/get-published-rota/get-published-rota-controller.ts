import { handlerFor, reply } from '#src/contracts/endpoint.js';
import { getPublishedRotaContract } from './get-published-rota-contract.js';
import type { GetPublishedRotaService } from './get-published-rota-service.js';

export function getPublishedRotaController(getPublishedRota: GetPublishedRotaService) {
  return handlerFor(getPublishedRotaContract, async ({ venue, department, params }) =>
    reply(await getPublishedRota(venue, department, params.weekStart)),
  );
}
