import { endpoint, type EndpointGroup } from '#src/contracts/endpoint.js';
import type { Db } from '#src/lib/db.js';
import { getAppIconContract } from '#src/routes/staff-apps/get-app-icon/get-app-icon-contract.js';
import { getAppIconController } from '#src/routes/staff-apps/get-app-icon/get-app-icon-controller.js';
import { createGetAppIconService } from '#src/routes/staff-apps/get-app-icon/get-app-icon-service.js';
import { getAppManifestContract } from '#src/routes/staff-apps/get-app-manifest/get-app-manifest-contract.js';
import { getAppManifestController } from '#src/routes/staff-apps/get-app-manifest/get-app-manifest-controller.js';
import { createGetAppManifestService } from '#src/routes/staff-apps/get-app-manifest/get-app-manifest-service.js';

export function staffAppEndpoints({ db }: { db: Db }): EndpointGroup {
  return {
    tag: 'Staff Apps',
    endpoints: [
      endpoint(getAppManifestContract, getAppManifestController(createGetAppManifestService({ db }))),
      endpoint(getAppIconContract, getAppIconController(createGetAppIconService({ db }))),
    ],
  };
}
