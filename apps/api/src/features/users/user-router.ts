import { endpoint, type EndpointGroup } from '#src/contracts/endpoint.js';
import type { Db } from '#src/lib/db.js';
import { getCurrentUserContract } from '#src/features/users/get-current-user/get-current-user-contract.js';
import { getCurrentUserController } from '#src/features/users/get-current-user/get-current-user-controller.js';
import { createGetCurrentUserService } from '#src/features/users/get-current-user/get-current-user-service.js';
import { recordSignInContract } from '#src/features/users/record-sign-in/record-sign-in-contract.js';
import { recordSignInController } from '#src/features/users/record-sign-in/record-sign-in-controller.js';
import { createRecordSignInService } from '#src/features/users/record-sign-in/record-sign-in-service.js';

export function userEndpoints({ db }: { db: Db }): EndpointGroup {
  return {
    tag: 'Users',
    endpoints: [
      endpoint(recordSignInContract, recordSignInController(createRecordSignInService({ db }))),
      endpoint(getCurrentUserContract, getCurrentUserController(createGetCurrentUserService())),
    ],
  };
}
