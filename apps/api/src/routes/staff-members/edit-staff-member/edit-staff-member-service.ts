import { apiErrorCode, type StaffMemberContactRequest } from '@rota-ready/shared';
import type { Db } from '#src/lib/db.js';
import { refuse } from '#src/lib/service-result.js';
import { isEmailTaken, type StaffMemberKey } from '#src/modules/staff-members/staff-member-data.js';
import { saveStaffMember, withStaffMemberLocked } from '#src/modules/staff-members/staff-member-service.js';

export function createEditStaffMemberService({ db }: { db: Db }) {
  return function editStaffMember(key: StaffMemberKey, { version, ...contact }: StaffMemberContactRequest) {
    return withStaffMemberLocked(db, { ...key, seenVersion: version }, async (tx) => {
      if (contact.email && (await isEmailTaken(tx, { venueId: key.venueId, email: contact.email, exceptId: key.id }))) {
        return refuse(apiErrorCode.staff_member_email_taken);
      }
      return saveStaffMember(tx, key, contact);
    });
  };
}

export type EditStaffMemberService = ReturnType<typeof createEditStaffMemberService>;
