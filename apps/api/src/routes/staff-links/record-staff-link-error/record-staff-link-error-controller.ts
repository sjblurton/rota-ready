import { handlerFor } from '#src/contracts/endpoint.js';
import { recordStaffLinkErrorContract } from './record-staff-link-error-contract.js';
import type { RecordStaffLinkErrorService } from './record-staff-link-error-service.js';

export function recordStaffLinkErrorController(recordStaffLinkError: RecordStaffLinkErrorService) {
  return handlerFor(recordStaffLinkErrorContract, ({ staffMember, params, body }) =>
    recordStaffLinkError(staffMember, params.token, body),
  );
}
