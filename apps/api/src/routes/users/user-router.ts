import { endpoint, type EndpointGroup } from '#src/contracts/endpoint.js';
import type { Db } from '#src/lib/db.js';
import { getCurrentUserContract } from '#src/routes/users/get-current-user/get-current-user-contract.js';
import { getCurrentUserController } from '#src/routes/users/get-current-user/get-current-user-controller.js';
import { createGetCurrentUserService } from '#src/routes/users/get-current-user/get-current-user-service.js';
import { recordSignInContract } from '#src/routes/users/record-sign-in/record-sign-in-contract.js';
import { recordSignInController } from '#src/routes/users/record-sign-in/record-sign-in-controller.js';
import { createRecordSignInService } from '#src/routes/users/record-sign-in/record-sign-in-service.js';

export function userEndpoints({ db }: { db: Db }): EndpointGroup {
  return {
    tag: 'Users',
    endpoints: [
      endpoint(recordSignInContract, recordSignInController(createRecordSignInService({ db }))),
      endpoint(getCurrentUserContract, getCurrentUserController(createGetCurrentUserService())),
    ],
  };
}
