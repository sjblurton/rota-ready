import { endpoint, type EndpointGroup } from '#src/contracts/endpoint.js';
import type { Clock } from '#src/lib/clock.js';
import type { Db } from '#src/lib/db.js';
import { recordUsageContract } from '#src/routes/usage/record-usage/record-usage-contract.js';
import { recordUsageController } from '#src/routes/usage/record-usage/record-usage-controller.js';
import { createRecordUsageService } from '#src/routes/usage/record-usage/record-usage-service.js';

export function usageEndpoints({ db, clock }: { db: Db; clock: Clock }): EndpointGroup {
  return {
    tag: 'Usage',
    endpoints: [endpoint(recordUsageContract, recordUsageController(createRecordUsageService({ db, clock })))],
  };
}
