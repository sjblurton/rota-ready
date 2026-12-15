import { endpoint, type EndpointGroup } from '#src/contracts/endpoint.js';
import type { Clock } from '#src/lib/clock.js';
import type { Db } from '#src/lib/db.js';
import type { SourceMapSource } from '#src/lib/source-map-source.js';
import { createBrowserStackMapper } from '#src/modules/error-records/map-browser-stack/map-browser-stack.js';
import { recordBrowserErrorContract } from '#src/routes/browser-errors/record-browser-error/record-browser-error-contract.js';
import { recordBrowserErrorController } from '#src/routes/browser-errors/record-browser-error/record-browser-error-controller.js';
import { createRecordBrowserErrorService } from '#src/routes/browser-errors/record-browser-error/record-browser-error-service.js';

export function browserErrorEndpoints({
  db,
  clock,
  webUrl,
  sourceMapSource,
}: {
  db: Db;
  clock: Clock;
  webUrl: string;
  sourceMapSource: SourceMapSource;
}): EndpointGroup {
  const mapBrowserStack = createBrowserStackMapper({ webUrl, source: sourceMapSource, clock });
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
