import { endpoint, type EndpointGroup } from '#src/contracts/endpoint.js';
import { checkOperatorContract } from '#src/routes/operator/check-operator/check-operator-contract.js';
import { checkOperatorController } from '#src/routes/operator/check-operator/check-operator-controller.js';

export function operatorEndpoints(): EndpointGroup {
  return {
    tag: 'Operator',
    endpoints: [endpoint(checkOperatorContract, checkOperatorController())],
  };
}
