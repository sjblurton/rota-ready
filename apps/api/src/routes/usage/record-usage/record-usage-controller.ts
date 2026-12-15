import { handlerFor } from '#src/contracts/endpoint.js';
import { recordUsageContract } from './record-usage-contract.js';
import type { RecordUsageService } from './record-usage-service.js';

export function recordUsageController(recordUsage: RecordUsageService) {
  return handlerFor(recordUsageContract, ({ user, body }) => recordUsage(user.id, body));
}
