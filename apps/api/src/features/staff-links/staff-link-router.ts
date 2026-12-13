import { endpoint, type EndpointGroup } from '#src/contracts/endpoint.js';
import type { Clock } from '#src/lib/clock.js';
import type { Db } from '#src/lib/db.js';
import { getStaffLinkPageContract } from '#src/features/staff-links/get-staff-link-page/get-staff-link-page-contract.js';
import { getStaffLinkPageController } from '#src/features/staff-links/get-staff-link-page/get-staff-link-page-controller.js';
import { createGetStaffLinkPageService } from '#src/features/staff-links/get-staff-link-page/get-staff-link-page-service.js';
import { respondToShiftContract } from '#src/features/staff-links/respond-to-shift/respond-to-shift-contract.js';
import { respondToShiftController } from '#src/features/staff-links/respond-to-shift/respond-to-shift-controller.js';
import { createRespondToShiftService } from '#src/features/staff-links/respond-to-shift/respond-to-shift-service.js';

export function staffLinkEndpoints({ db, clock }: { db: Db; clock: Clock }): EndpointGroup {
  return {
    tag: 'Staff Links',
    endpoints: [
      endpoint(
        getStaffLinkPageContract,
        getStaffLinkPageController(createGetStaffLinkPageService({ db, clock }), clock),
      ),
      endpoint(respondToShiftContract, respondToShiftController(createRespondToShiftService({ db, clock }), clock)),
    ],
  };
}
