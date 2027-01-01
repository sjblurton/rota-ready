import { byStaffMemberName, memberRole, type MemberRole } from '@rota-ready/shared';
import type { StaffLinkEmailResult, StaffMemberWithStaffLink } from './notify-staff-service.js';

export function toStaffMemberToNotify({ staffMember: { id, name, phone }, staffLinkToken }: StaffMemberWithStaffLink) {
  return { staffMemberId: id, name, phone, staffLinkToken };
}

function toManagerEmail({ staffMember: { id, name }, status }: StaffLinkEmailResult) {
  return { staffMemberId: id, name, status, phone: null, staffLinkToken: null };
}

function toOwnerEmail(email: StaffLinkEmailResult) {
  return { ...toStaffMemberToNotify(email), status: email.status };
}

export function toEmails(emails: StaffLinkEmailResult[], role: MemberRole) {
  const toEmail = role === memberRole.manager ? toManagerEmail : toOwnerEmail;
  return emails.map((email) => toEmail(email)).toSorted(byStaffMemberName);
}
