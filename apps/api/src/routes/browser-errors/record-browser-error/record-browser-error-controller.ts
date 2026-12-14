import { handlerFor } from '#src/contracts/endpoint.js';
import { recordBrowserErrorContract } from './record-browser-error-contract.js';
import type { RecordBrowserErrorService } from './record-browser-error-service.js';

export function recordBrowserErrorController(recordBrowserError: RecordBrowserErrorService) {
  return handlerFor(recordBrowserErrorContract, ({ user, body }) => recordBrowserError(user.id, body));
}
