import type { Logger } from 'pino';
import { endpoint, type EndpointGroup } from '#src/contracts/endpoint.js';
import type { Clock } from '#src/lib/clock.js';
import type { Db } from '#src/lib/db.js';
import { createDemoTemplates } from '#src/modules/demo-templates/demo-template-service.js';
import { checkOperatorContract } from '#src/routes/operator/check-operator/check-operator-contract.js';
import { checkOperatorController } from '#src/routes/operator/check-operator/check-operator-controller.js';
import { getErrorContract } from '#src/routes/operator/get-error/get-error-contract.js';
import { getErrorController } from '#src/routes/operator/get-error/get-error-controller.js';
import { createGetErrorService } from '#src/routes/operator/get-error/get-error-service.js';
import { listErrorsContract } from '#src/routes/operator/list-errors/list-errors-contract.js';
import { listErrorsController } from '#src/routes/operator/list-errors/list-errors-controller.js';
import { createListErrorsService } from '#src/routes/operator/list-errors/list-errors-service.js';
import { muteErrorContract } from '#src/routes/operator/mute-error/mute-error-contract.js';
import { muteErrorController } from '#src/routes/operator/mute-error/mute-error-controller.js';
import { createMuteErrorService } from '#src/routes/operator/mute-error/mute-error-service.js';
import { unmuteErrorContract } from '#src/routes/operator/unmute-error/unmute-error-contract.js';
import { unmuteErrorController } from '#src/routes/operator/unmute-error/unmute-error-controller.js';
import { createUnmuteErrorService } from '#src/routes/operator/unmute-error/unmute-error-service.js';
import { getUsageContract } from '#src/routes/operator/get-usage/get-usage-contract.js';
import { getUsageController } from '#src/routes/operator/get-usage/get-usage-controller.js';
import { createGetUsageService } from '#src/routes/operator/get-usage/get-usage-service.js';
import { getVenueUsageContract } from '#src/routes/operator/get-venue-usage/get-venue-usage-contract.js';
import { getVenueUsageController } from '#src/routes/operator/get-venue-usage/get-venue-usage-controller.js';
import { createGetVenueUsageService } from '#src/routes/operator/get-venue-usage/get-venue-usage-service.js';
import { listVenueErrorsContract } from '#src/routes/operator/list-venue-errors/list-venue-errors-contract.js';
import { listVenueErrorsController } from '#src/routes/operator/list-venue-errors/list-venue-errors-controller.js';
import { createListVenueErrorsService } from '#src/routes/operator/list-venue-errors/list-venue-errors-service.js';
import { listVenuesContract } from '#src/routes/operator/list-venues/list-venues-contract.js';
import { listVenuesController } from '#src/routes/operator/list-venues/list-venues-controller.js';
import { createListVenuesService } from '#src/routes/operator/list-venues/list-venues-service.js';
import { timeDemoCopyContract } from '#src/routes/operator/time-demo-copy/time-demo-copy-contract.js';
import { timeDemoCopyController } from '#src/routes/operator/time-demo-copy/time-demo-copy-controller.js';
import { createTimeDemoCopyService } from '#src/routes/operator/time-demo-copy/time-demo-copy-service.js';

type OperatorEndpointsArguments = { db: Db; clock: Clock; staffLinkKey: Buffer; logger: Logger };

export function operatorEndpoints({ db, clock, staffLinkKey, logger }: OperatorEndpointsArguments): EndpointGroup {
  const templates = createDemoTemplates({ db, clock, staffLinkKey, logger });
  return {
    tag: 'Operator',
    endpoints: [
      endpoint(checkOperatorContract, checkOperatorController()),
      endpoint(listErrorsContract, listErrorsController(createListErrorsService({ db }))),
      endpoint(getErrorContract, getErrorController(createGetErrorService({ db }))),
      endpoint(muteErrorContract, muteErrorController(createMuteErrorService({ db, clock }))),
      endpoint(unmuteErrorContract, unmuteErrorController(createUnmuteErrorService({ db }))),
      endpoint(getUsageContract, getUsageController(createGetUsageService({ db, clock }))),
      endpoint(listVenuesContract, listVenuesController(createListVenuesService({ db, clock }))),
      endpoint(getVenueUsageContract, getVenueUsageController(createGetVenueUsageService({ db, clock }))),
      endpoint(listVenueErrorsContract, listVenueErrorsController(createListVenueErrorsService({ db }))),
      endpoint(timeDemoCopyContract, timeDemoCopyController(createTimeDemoCopyService({ db, templates }))),
    ],
  };
}
