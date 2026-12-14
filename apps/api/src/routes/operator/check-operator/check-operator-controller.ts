import { handlerFor, reply } from '#src/contracts/endpoint.js';
import { checkOperatorContract } from './check-operator-contract.js';

export function checkOperatorController() {
  return handlerFor(checkOperatorContract, ({ identity }) => Promise.resolve(reply({ email: identity.email })));
}
