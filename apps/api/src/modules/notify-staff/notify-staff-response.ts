import { byStaffMemberName } from '@rota-ready/shared';
import type { StaffLinkEmailResult, StaffMemberWithStaffLink } from './notify-staff-service.js';

export function toStaffMemberToNotify({ staffMember: { id, name, phone }, staffLinkToken }: StaffMemberWithStaffLink) {
  return { staffMemberId: id, name, phone, staffLinkToken };
}

export function toEmails(emails: StaffLinkEmailResult[]) {
  return emails.map((email) => ({ ...toStaffMemberToNotify(email), status: email.status })).toSorted(byStaffMemberName);
}
