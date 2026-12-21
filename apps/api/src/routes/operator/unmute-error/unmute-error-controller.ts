import { handlerFor, reply } from '#src/contracts/endpoint.js';
import { toErrorGroup } from '#src/modules/error-records/error-group-response.js';
import { unmuteErrorContract } from './unmute-error-contract.js';
import type { UnmuteErrorService } from './unmute-error-service.js';

export function unmuteErrorController(unmuteError: UnmuteErrorService) {
  return handlerFor(unmuteErrorContract, async ({ params }) => {
    const result = await unmuteError(params.groupId);
    return result.ok ? reply(toErrorGroup(result.group)) : result;
  });
}
