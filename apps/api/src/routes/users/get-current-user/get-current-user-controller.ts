import { handlerFor, reply } from '#src/contracts/endpoint.js';
import { toCurrentUser } from '#src/modules/users/current-user-response.js';
import { getCurrentUserContract } from './get-current-user-contract.js';
import type { GetCurrentUserService } from './get-current-user-service.js';

export function getCurrentUserController(getCurrentUser: GetCurrentUserService) {
  return handlerFor(getCurrentUserContract, ({ user }) => {
    const currentUser = toCurrentUser(getCurrentUser(user));
    return Promise.resolve(reply(currentUser));
  });
}
