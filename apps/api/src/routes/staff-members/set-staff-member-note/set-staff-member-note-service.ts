import type { StaffMemberNoteRequest } from '@rota-ready/shared';
import type { Db } from '#src/lib/db.js';
import type { StaffMemberKey } from '#src/modules/staff-members/staff-member-data.js';
import { saveStaffMember, withStaffMemberLocked } from '#src/modules/staff-members/staff-member-service.js';

export function createSetStaffMemberNoteService({ db }: { db: Db }) {
  return function setStaffMemberNote(key: StaffMemberKey, { note, version }: StaffMemberNoteRequest) {
    return withStaffMemberLocked(db, { ...key, seenVersion: version }, (tx) => saveStaffMember(tx, key, { note }));
  };
}

export type SetStaffMemberNoteService = ReturnType<typeof createSetStaffMemberNoteService>;
