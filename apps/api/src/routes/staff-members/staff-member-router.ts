import { endpoint, type EndpointGroup } from '#src/contracts/endpoint.js';
import type { Clock } from '#src/lib/clock.js';
import type { Db } from '#src/lib/db.js';
import type { BankHolidayService } from '#src/modules/bank-holidays/bank-holiday-service.js';
import { addStaffMemberContract } from '#src/routes/staff-members/add-staff-member/add-staff-member-contract.js';
import { addStaffMemberController } from '#src/routes/staff-members/add-staff-member/add-staff-member-controller.js';
import { createAddStaffMemberService } from '#src/routes/staff-members/add-staff-member/add-staff-member-service.js';
import { archiveStaffMemberContract } from '#src/routes/staff-members/archive-staff-member/archive-staff-member-contract.js';
import { archiveStaffMemberController } from '#src/routes/staff-members/archive-staff-member/archive-staff-member-controller.js';
import { createArchiveStaffMemberService } from '#src/routes/staff-members/archive-staff-member/archive-staff-member-service.js';
import { editStaffMemberContract } from '#src/routes/staff-members/edit-staff-member/edit-staff-member-contract.js';
import { editStaffMemberController } from '#src/routes/staff-members/edit-staff-member/edit-staff-member-controller.js';
import { createEditStaffMemberService } from '#src/routes/staff-members/edit-staff-member/edit-staff-member-service.js';
import { getDaysWorkedContract } from '#src/routes/staff-members/get-days-worked/get-days-worked-contract.js';
import { getDaysWorkedController } from '#src/routes/staff-members/get-days-worked/get-days-worked-controller.js';
import { createGetDaysWorkedService } from '#src/routes/staff-members/get-days-worked/get-days-worked-service.js';
import { getDepartmentDaysWorkedContract } from '#src/routes/staff-members/get-department-days-worked/get-department-days-worked-contract.js';
import { getDepartmentDaysWorkedController } from '#src/routes/staff-members/get-department-days-worked/get-department-days-worked-controller.js';
import { createGetDepartmentDaysWorkedService } from '#src/routes/staff-members/get-department-days-worked/get-department-days-worked-service.js';
import { getBusyTimesContract } from '#src/routes/staff-members/get-busy-times/get-busy-times-contract.js';
import { getBusyTimesController } from '#src/routes/staff-members/get-busy-times/get-busy-times-controller.js';
import { createGetBusyTimesService } from '#src/routes/staff-members/get-busy-times/get-busy-times-service.js';
import { getStaffLinkContract } from '#src/routes/staff-members/get-staff-link/get-staff-link-contract.js';
import { getStaffLinkController } from '#src/routes/staff-members/get-staff-link/get-staff-link-controller.js';
import { createGetStaffLinkService } from '#src/routes/staff-members/get-staff-link/get-staff-link-service.js';
import { listStaffMembersContract } from '#src/routes/staff-members/list-staff-members/list-staff-members-contract.js';
import { listStaffMembersController } from '#src/routes/staff-members/list-staff-members/list-staff-members-controller.js';
import { createListStaffMembersService } from '#src/routes/staff-members/list-staff-members/list-staff-members-service.js';
import { regenerateStaffLinkContract } from '#src/routes/staff-members/regenerate-staff-link/regenerate-staff-link-contract.js';
import { regenerateStaffLinkController } from '#src/routes/staff-members/regenerate-staff-link/regenerate-staff-link-controller.js';
import { createRegenerateStaffLinkService } from '#src/routes/staff-members/regenerate-staff-link/regenerate-staff-link-service.js';
import { setStaffMemberHoursContract } from '#src/routes/staff-members/set-staff-member-hours/set-staff-member-hours-contract.js';
import { setStaffMemberHoursController } from '#src/routes/staff-members/set-staff-member-hours/set-staff-member-hours-controller.js';
import { createSetStaffMemberHoursService } from '#src/routes/staff-members/set-staff-member-hours/set-staff-member-hours-service.js';
import { setStaffMemberNoteContract } from '#src/routes/staff-members/set-staff-member-note/set-staff-member-note-contract.js';
import { setStaffMemberNoteController } from '#src/routes/staff-members/set-staff-member-note/set-staff-member-note-controller.js';
import { createSetStaffMemberNoteService } from '#src/routes/staff-members/set-staff-member-note/set-staff-member-note-service.js';
import { setStaffMemberRolesContract } from '#src/routes/staff-members/set-staff-member-roles/set-staff-member-roles-contract.js';
import { setStaffMemberRolesController } from '#src/routes/staff-members/set-staff-member-roles/set-staff-member-roles-controller.js';
import { createSetStaffMemberRolesService } from '#src/routes/staff-members/set-staff-member-roles/set-staff-member-roles-service.js';
import { createStaffMemberService } from '#src/modules/staff-members/staff-member-service.js';

interface StaffMemberEndpointDependencies {
  db: Db;
  clock: Clock;
  bankHolidays: BankHolidayService;
  staffLinkKey: Buffer;
}

export function staffMemberEndpoints({
  db,
  clock,
  bankHolidays,
  staffLinkKey,
}: StaffMemberEndpointDependencies): EndpointGroup {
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
      endpoint(getDaysWorkedContract, getDaysWorkedController(createGetDaysWorkedService({ db, clock, bankHolidays }))),
      endpoint(
        getDepartmentDaysWorkedContract,
        getDepartmentDaysWorkedController(createGetDepartmentDaysWorkedService({ db, clock, bankHolidays })),
      ),
      endpoint(getBusyTimesContract, getBusyTimesController(createGetBusyTimesService({ db }))),
      endpoint(getStaffLinkContract, getStaffLinkController(createGetStaffLinkService({ db, staffMembers }))),
      endpoint(
        regenerateStaffLinkContract,
        regenerateStaffLinkController(createRegenerateStaffLinkService({ db, staffLinkKey })),
      ),
    ],
  };
}
