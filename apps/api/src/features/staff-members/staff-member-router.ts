import { endpoint, type EndpointGroup } from '#src/contracts/endpoint.js';
import type { Clock } from '#src/lib/clock.js';
import type { Db } from '#src/lib/db.js';
import { addStaffMemberContract } from '#src/features/staff-members/add-staff-member/add-staff-member-contract.js';
import { addStaffMemberController } from '#src/features/staff-members/add-staff-member/add-staff-member-controller.js';
import { createAddStaffMemberService } from '#src/features/staff-members/add-staff-member/add-staff-member-service.js';
import { archiveStaffMemberContract } from '#src/features/staff-members/archive-staff-member/archive-staff-member-contract.js';
import { archiveStaffMemberController } from '#src/features/staff-members/archive-staff-member/archive-staff-member-controller.js';
import { createArchiveStaffMemberService } from '#src/features/staff-members/archive-staff-member/archive-staff-member-service.js';
import { editStaffMemberContract } from '#src/features/staff-members/edit-staff-member/edit-staff-member-contract.js';
import { editStaffMemberController } from '#src/features/staff-members/edit-staff-member/edit-staff-member-controller.js';
import { createEditStaffMemberService } from '#src/features/staff-members/edit-staff-member/edit-staff-member-service.js';
import { getStaffLinkContract } from '#src/features/staff-members/get-staff-link/get-staff-link-contract.js';
import { getStaffLinkController } from '#src/features/staff-members/get-staff-link/get-staff-link-controller.js';
import { createGetStaffLinkService } from '#src/features/staff-members/get-staff-link/get-staff-link-service.js';
import { listStaffMembersContract } from '#src/features/staff-members/list-staff-members/list-staff-members-contract.js';
import { listStaffMembersController } from '#src/features/staff-members/list-staff-members/list-staff-members-controller.js';
import { createListStaffMembersService } from '#src/features/staff-members/list-staff-members/list-staff-members-service.js';
import { regenerateStaffLinkContract } from '#src/features/staff-members/regenerate-staff-link/regenerate-staff-link-contract.js';
import { regenerateStaffLinkController } from '#src/features/staff-members/regenerate-staff-link/regenerate-staff-link-controller.js';
import { createRegenerateStaffLinkService } from '#src/features/staff-members/regenerate-staff-link/regenerate-staff-link-service.js';
import { setStaffMemberHoursContract } from '#src/features/staff-members/set-staff-member-hours/set-staff-member-hours-contract.js';
import { setStaffMemberHoursController } from '#src/features/staff-members/set-staff-member-hours/set-staff-member-hours-controller.js';
import { createSetStaffMemberHoursService } from '#src/features/staff-members/set-staff-member-hours/set-staff-member-hours-service.js';
import { setStaffMemberNoteContract } from '#src/features/staff-members/set-staff-member-note/set-staff-member-note-contract.js';
import { setStaffMemberNoteController } from '#src/features/staff-members/set-staff-member-note/set-staff-member-note-controller.js';
import { createSetStaffMemberNoteService } from '#src/features/staff-members/set-staff-member-note/set-staff-member-note-service.js';
import { setStaffMemberRolesContract } from '#src/features/staff-members/set-staff-member-roles/set-staff-member-roles-contract.js';
import { setStaffMemberRolesController } from '#src/features/staff-members/set-staff-member-roles/set-staff-member-roles-controller.js';
import { createSetStaffMemberRolesService } from '#src/features/staff-members/set-staff-member-roles/set-staff-member-roles-service.js';
import { createStaffMemberService } from './staff-member-service.js';

interface StaffMemberEndpointDependencies {
  db: Db;
  clock: Clock;
  staffLinkKey: Buffer;
}

export function staffMemberEndpoints({ db, clock, staffLinkKey }: StaffMemberEndpointDependencies): EndpointGroup {
  const staffMembers = createStaffMemberService({ db, staffLinkKey });
  return {
    tag: 'Staff Members',
    endpoints: [
      endpoint(listStaffMembersContract, listStaffMembersController(createListStaffMembersService({ db }))),
      endpoint(addStaffMemberContract, addStaffMemberController(createAddStaffMemberService({ db, staffLinkKey }))),
      endpoint(editStaffMemberContract, editStaffMemberController(createEditStaffMemberService({ db }))),
      endpoint(setStaffMemberRolesContract, setStaffMemberRolesController(createSetStaffMemberRolesService({ db }))),
      endpoint(setStaffMemberHoursContract, setStaffMemberHoursController(createSetStaffMemberHoursService({ db }))),
      endpoint(setStaffMemberNoteContract, setStaffMemberNoteController(createSetStaffMemberNoteService({ db }))),
      endpoint(
        archiveStaffMemberContract,
        archiveStaffMemberController(createArchiveStaffMemberService({ db, clock })),
      ),
      endpoint(getStaffLinkContract, getStaffLinkController(createGetStaffLinkService({ db, staffMembers }))),
      endpoint(
        regenerateStaffLinkContract,
        regenerateStaffLinkController(createRegenerateStaffLinkService({ db, staffLinkKey })),
      ),
    ],
  };
}
