import { handlerFor, reply } from '#src/contracts/endpoint.js';
import { toErrorGroup } from '#src/modules/error-records/error-group-response.js';
import { muteErrorContract } from './mute-error-contract.js';
import type { MuteErrorService } from './mute-error-service.js';

export function muteErrorController(muteError: MuteErrorService) {
  return handlerFor(muteErrorContract, async ({ params }) => {
    const result = await muteError(params.groupId);
    return result.ok ? reply(toErrorGroup(result.group)) : result;
  });
}
