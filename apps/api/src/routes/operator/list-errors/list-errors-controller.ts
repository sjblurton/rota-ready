import { handlerFor, reply } from '#src/contracts/endpoint.js';
import { toErrorGroup } from '#src/modules/error-records/error-group-response.js';
import { listErrorsContract } from './list-errors-contract.js';
import type { ListErrorsService } from './list-errors-service.js';

export function listErrorsController(listErrors: ListErrorsService) {
  return handlerFor(listErrorsContract, async () => {
    const groups = await listErrors();
    return reply(groups.map(toErrorGroup));
  });
}
