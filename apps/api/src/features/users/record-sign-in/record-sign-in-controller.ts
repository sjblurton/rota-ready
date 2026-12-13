import { handlerFor, reply } from '#src/contracts/endpoint.js';
import { toCurrentUser } from '#src/features/users/current-user-response.js';
import { recordSignInContract } from './record-sign-in-contract.js';
import type { RecordSignInService } from './record-sign-in-service.js';

export function recordSignInController(recordSignIn: RecordSignInService) {
  return handlerFor(recordSignInContract, async ({ identity }) => reply(toCurrentUser(await recordSignIn(identity))));
}
