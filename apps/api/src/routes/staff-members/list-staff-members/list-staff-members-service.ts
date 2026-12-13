import type { Db } from '#src/lib/db.js';
import { findActiveStaffMembers } from './list-staff-members-data.js';

export function createListStaffMembersService({ db }: { db: Db }) {
  return function listStaffMembers(venueId: string) {
    return findActiveStaffMembers(db, venueId);
  };
}

export type ListStaffMembersService = ReturnType<typeof createListStaffMembersService>;
