import { byStaffMemberName, memberRole, type MemberRole } from '@rota-ready/shared';
import type { StaffLinkEmailResult, StaffMemberWithStaffLink } from './notify-staff-service.js';

export function toStaffMemberToNotify({ staffMember: { id, name, phone }, staffLinkToken }: StaffMemberWithStaffLink) {
  return { staffMemberId: id, name, phone, staffLinkToken };
}

export function toEmails(emails: StaffLinkEmailResult[], role: MemberRole) {
  return emails
    .map((email) => ({
      ...toStaffMemberToNotify(email),
      ...(role === memberRole.manager && { phone: null, staffLinkToken: null }),
      status: email.status,
    }))
    .toSorted(byStaffMemberName);
}
