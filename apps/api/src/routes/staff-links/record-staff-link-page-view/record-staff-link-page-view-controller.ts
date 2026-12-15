import { handlerFor } from '#src/contracts/endpoint.js';
import { recordStaffLinkPageViewContract } from './record-staff-link-page-view-contract.js';
import type { RecordStaffLinkPageViewService } from './record-staff-link-page-view-service.js';

export function recordStaffLinkPageViewController(recordStaffLinkPageView: RecordStaffLinkPageViewService) {
  return handlerFor(recordStaffLinkPageViewContract, ({ staffMember }) => recordStaffLinkPageView(staffMember));
}
