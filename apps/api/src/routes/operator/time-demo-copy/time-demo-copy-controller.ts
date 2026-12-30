import { handlerFor, reply } from '#src/contracts/endpoint.js';
import { timeDemoCopyContract } from './time-demo-copy-contract.js';
import type { TimeDemoCopyService } from './time-demo-copy-service.js';

export function timeDemoCopyController(timeDemoCopy: TimeDemoCopyService) {
  return handlerFor(timeDemoCopyContract, async () => reply(await timeDemoCopy()));
}
