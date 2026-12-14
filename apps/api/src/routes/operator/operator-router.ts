import { endpoint, type EndpointGroup } from '#src/contracts/endpoint.js';
import type { Db } from '#src/lib/db.js';
import { checkOperatorContract } from '#src/routes/operator/check-operator/check-operator-contract.js';
import { checkOperatorController } from '#src/routes/operator/check-operator/check-operator-controller.js';
import { getErrorContract } from '#src/routes/operator/get-error/get-error-contract.js';
import { getErrorController } from '#src/routes/operator/get-error/get-error-controller.js';
import { createGetErrorService } from '#src/routes/operator/get-error/get-error-service.js';
import { listErrorsContract } from '#src/routes/operator/list-errors/list-errors-contract.js';
import { listErrorsController } from '#src/routes/operator/list-errors/list-errors-controller.js';
import { createListErrorsService } from '#src/routes/operator/list-errors/list-errors-service.js';

export function operatorEndpoints({ db }: { db: Db }): EndpointGroup {
  return {
    tag: 'Operator',
    endpoints: [
      endpoint(checkOperatorContract, checkOperatorController()),
      endpoint(listErrorsContract, listErrorsController(createListErrorsService({ db }))),
      endpoint(getErrorContract, getErrorController(createGetErrorService({ db }))),
    ],
  };
}
