import { Router } from 'express';
import type { Clock } from '#src/lib/clock.js';
import type { Db } from '#src/lib/db.js';
import { addStaffMemberController } from '#src/features/staff-members/add-staff-member/add-staff-member-controller.js';
import { createAddStaffMemberService } from '#src/features/staff-members/add-staff-member/add-staff-member-service.js';
import { archiveStaffMemberController } from '#src/features/staff-members/archive-staff-member/archive-staff-member-controller.js';
import { createArchiveStaffMemberService } from '#src/features/staff-members/archive-staff-member/archive-staff-member-service.js';
import { editStaffMemberController } from '#src/features/staff-members/edit-staff-member/edit-staff-member-controller.js';
import { createEditStaffMemberService } from '#src/features/staff-members/edit-staff-member/edit-staff-member-service.js';
import { getStaffLinkController } from '#src/features/staff-members/get-staff-link/get-staff-link-controller.js';
import { createGetStaffLinkService } from '#src/features/staff-members/get-staff-link/get-staff-link-service.js';
import { listStaffMembersController } from '#src/features/staff-members/list-staff-members/list-staff-members-controller.js';
import { createListStaffMembersService } from '#src/features/staff-members/list-staff-members/list-staff-members-service.js';
import { regenerateStaffLinkController } from '#src/features/staff-members/regenerate-staff-link/regenerate-staff-link-controller.js';
import { createRegenerateStaffLinkService } from '#src/features/staff-members/regenerate-staff-link/regenerate-staff-link-service.js';
import { setStaffMemberHoursController } from '#src/features/staff-members/set-staff-member-hours/set-staff-member-hours-controller.js';
import { createSetStaffMemberHoursService } from '#src/features/staff-members/set-staff-member-hours/set-staff-member-hours-service.js';
import { setStaffMemberNoteController } from '#src/features/staff-members/set-staff-member-note/set-staff-member-note-controller.js';
import { createSetStaffMemberNoteService } from '#src/features/staff-members/set-staff-member-note/set-staff-member-note-service.js';
import { setStaffMemberRolesController } from '#src/features/staff-members/set-staff-member-roles/set-staff-member-roles-controller.js';
import { createSetStaffMemberRolesService } from '#src/features/staff-members/set-staff-member-roles/set-staff-member-roles-service.js';
import { createStaffMemberService } from './staff-member-service.js';

interface StaffMemberRouterDependencies {
  db: Db;
  clock: Clock;
  staffLinkKey: Buffer;
}

export function staffMemberRouter({ db, clock, staffLinkKey }: StaffMemberRouterDependencies): Router {
  const staffMembers = createStaffMemberService({ db, staffLinkKey });
  const router = Router();
  router.get('/', listStaffMembersController(createListStaffMembersService({ db })));
  router.post('/', addStaffMemberController(createAddStaffMemberService({ db, staffLinkKey })));
  router.patch('/:staffMemberId', editStaffMemberController(createEditStaffMemberService({ db })));
  router.put('/:staffMemberId/roles', setStaffMemberRolesController(createSetStaffMemberRolesService({ db })));
  router.put('/:staffMemberId/hours', setStaffMemberHoursController(createSetStaffMemberHoursService({ db })));
  router.put('/:staffMemberId/note', setStaffMemberNoteController(createSetStaffMemberNoteService({ db })));
  router.post('/:staffMemberId/archive', archiveStaffMemberController(createArchiveStaffMemberService({ db, clock })));
  router.get('/:staffMemberId/staff-link', getStaffLinkController(createGetStaffLinkService({ db, staffMembers })));
  router.post(
    '/:staffMemberId/staff-link/regenerate',
    regenerateStaffLinkController(createRegenerateStaffLinkService({ db, staffLinkKey })),
  );
  return router;
}
