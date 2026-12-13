import { byStaffMemberName } from '@rota-ready/shared';
import type { StaffLinkEmailResult, StaffMemberWithStaffLink } from './notify-staff-service.js';

export function toStaffMemberToNotify({ staffMember: { id, name }, staffLinkToken }: StaffMemberWithStaffLink) {
  return { staffMemberId: id, name, staffLinkToken };
}

export function toEmails(emails: StaffLinkEmailResult[]) {
  return emails
    .map(({ staffMember: { id, name }, status }) => ({ staffMemberId: id, name, status }))
    .sort(byStaffMemberName);
}
