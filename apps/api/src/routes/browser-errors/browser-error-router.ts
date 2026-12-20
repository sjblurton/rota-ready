import { endpoint, type EndpointGroup } from '#src/contracts/endpoint.js';
import type { Clock } from '#src/lib/clock.js';
import type { Db } from '#src/lib/db.js';
import type { MapBrowserStack } from '#src/modules/error-records/map-browser-stack/map-browser-stack.js';
import { recordBrowserErrorContract } from '#src/routes/browser-errors/record-browser-error/record-browser-error-contract.js';
import { recordBrowserErrorController } from '#src/routes/browser-errors/record-browser-error/record-browser-error-controller.js';
import { createRecordBrowserErrorService } from '#src/routes/browser-errors/record-browser-error/record-browser-error-service.js';

type BrowserErrorEndpointsArguments = {
  db: Db;
  clock: Clock;
  mapBrowserStack: MapBrowserStack;
};

export function browserErrorEndpoints({ db, clock, mapBrowserStack }: BrowserErrorEndpointsArguments): EndpointGroup {
  return {
    tag: 'Errors',
    endpoints: [
      endpoint(
        recordBrowserErrorContract,
        recordBrowserErrorController(createRecordBrowserErrorService({ db, clock, mapBrowserStack })),
      ),
    ],
  };
}
