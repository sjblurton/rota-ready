import { handlerFor, reply } from '#src/contracts/endpoint.js';
import { listVenuesContract } from './list-venues-contract.js';
import type { ListVenuesService } from './list-venues-service.js';

export function listVenuesController(listVenues: ListVenuesService) {
  return handlerFor(listVenuesContract, async () => reply(await listVenues()));
}
