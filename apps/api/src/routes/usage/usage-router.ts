import { endpoint, type EndpointGroup } from '#src/contracts/endpoint.js';
import type { Clock } from '#src/lib/clock.js';
import type { Db } from '#src/lib/db.js';
import { recordUsageContract } from '#src/routes/usage/record-usage/record-usage-contract.js';
import { recordUsageController } from '#src/routes/usage/record-usage/record-usage-controller.js';
import { createRecordUsageService } from '#src/routes/usage/record-usage/record-usage-service.js';

type UsageEndpointsArguments = { db: Db; clock: Clock };

export function usageEndpoints({ db, clock }: UsageEndpointsArguments): EndpointGroup {
  return {
    tag: 'Usage',
    endpoints: [endpoint(recordUsageContract, recordUsageController(createRecordUsageService({ db, clock })))],
  };
}
