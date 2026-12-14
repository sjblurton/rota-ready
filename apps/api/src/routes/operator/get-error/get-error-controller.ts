import { handlerFor, reply } from '#src/contracts/endpoint.js';
import { toErrorGroupDetail } from '#src/modules/error-records/error-group-response.js';
import { getErrorContract } from './get-error-contract.js';
import type { GetErrorService } from './get-error-service.js';

export function getErrorController(getError: GetErrorService) {
  return handlerFor(getErrorContract, async ({ params }) => {
    const found = await getError(params.groupId);
    return found.ok ? reply(toErrorGroupDetail(found.group, found.occurrences)) : found;
  });
}
