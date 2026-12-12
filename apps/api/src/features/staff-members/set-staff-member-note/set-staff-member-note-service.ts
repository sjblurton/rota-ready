import type { StaffMemberNote } from '@rota-ready/shared';
import type { Db } from '#src/lib/db.js';
import type { StaffMemberKey } from '#src/features/staff-members/staff-member-data.js';
import { saveStaffMember, withStaffMemberLocked } from '#src/features/staff-members/staff-member-service.js';

export function createSetStaffMemberNoteService({ db }: { db: Db }) {
  return function setStaffMemberNote(key: StaffMemberKey, { note }: StaffMemberNote) {
    return withStaffMemberLocked(db, key, (tx) => saveStaffMember(tx, key, { note }));
  };
}

export type SetStaffMemberNoteService = ReturnType<typeof createSetStaffMemberNoteService>;
