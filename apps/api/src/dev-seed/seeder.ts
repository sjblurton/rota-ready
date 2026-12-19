import type {
  ApiErrorCode,
  BankHoliday,
  CreateVenueRequest,
  NewDepartment,
  NewRole,
  NewRotaRow,
  OpeningHoursRequest,
  Plan,
  ShiftRequest,
  ShiftNeedRequest,
  ShiftAnswer,
  SpecialDayRequest,
  StaffMemberDetails,
  StaffMemberHours,
  StaffMemberRoles,
  UnavailableDateRequest,
  UnavailableEveryWeekRequest,
  UpdateDepartment,
} from '@rota-ready/shared';
import { pino } from 'pino';
import type { DepartmentAccessLevel, Shift, StaffMember, Venue } from '#src/generated/prisma/client.js';
import type { Db } from '#src/lib/db.js';
import type { Refused } from '#src/lib/service-result.js';
import { createBankHolidayService } from '#src/modules/bank-holidays/bank-holiday-service.js';
import { createAddDepartmentService } from '#src/routes/departments/add-department/add-department-service.js';
import { createDepartmentService } from '#src/modules/departments/department-service.js';
import { createUpdateDepartmentService } from '#src/routes/departments/update-department/update-department-service.js';
import { createSetOpeningHoursService } from '#src/routes/opening-hours/set-opening-hours/set-opening-hours-service.js';
import { createAddRoleService } from '#src/routes/roles/add-role/add-role-service.js';
import { createMoveRoleService } from '#src/routes/roles/move-role/move-role-service.js';
import { createAddRowService } from '#src/routes/rota/add-row/add-row-service.js';
import { createCopyLastWeekService } from '#src/routes/rota/copy-last-week/copy-last-week-service.js';
import { createPublishService } from '#src/routes/rota/publish/publish-service.js';
import { createAddShiftService } from '#src/routes/rota/add-shift/add-shift-service.js';
import { createDeleteShiftService } from '#src/routes/rota/delete-shift/delete-shift-service.js';
import { createEditShiftService } from '#src/routes/rota/edit-shift/edit-shift-service.js';
import { createAddShiftNeedService } from '#src/routes/shift-needs/add-shift-need/add-shift-need-service.js';
import { createAddSpecialDayService } from '#src/routes/special-days/add-special-day/add-special-day-service.js';
import { createRespondToShiftService } from '#src/routes/staff-links/respond-to-shift/respond-to-shift-service.js';
import { createStaffLinkService } from '#src/modules/staff-links/staff-link-service.js';
import { createAddStaffMemberService } from '#src/routes/staff-members/add-staff-member/add-staff-member-service.js';
import { createArchiveStaffMemberService } from '#src/routes/staff-members/archive-staff-member/archive-staff-member-service.js';
import { createGetStaffLinkService } from '#src/routes/staff-members/get-staff-link/get-staff-link-service.js';
import { createSetStaffMemberHoursService } from '#src/routes/staff-members/set-staff-member-hours/set-staff-member-hours-service.js';
import { createSetStaffMemberRolesService } from '#src/routes/staff-members/set-staff-member-roles/set-staff-member-roles-service.js';
import { createStaffMemberService } from '#src/modules/staff-members/staff-member-service.js';
import { createAddUnavailableDateService } from '#src/routes/unavailable-dates/add-unavailable-date/add-unavailable-date-service.js';
import { createAddUnavailableEveryWeekService } from '#src/routes/unavailable-every-week/add-unavailable-every-week/add-unavailable-every-week-service.js';
import { createRecordSignInService } from '#src/routes/users/record-sign-in/record-sign-in-service.js';
import { createCreateVenueService } from '#src/routes/venues/create-venue/create-venue-service.js';
import { addVenueManager } from '#src/modules/venues/venue-data.js';

import { operatorRecordsFor } from './operator-records.js';

export interface SeedOwner {
  id: string;
  email: string;
}

export interface SeedDepartment {
  id: string;
  venueId: string;
  name: string;
}

class SeedRefusedError extends Error {
  constructor(step: string, code: ApiErrorCode) {
    super(`The app refused to ${step}: ${code}`);
  }
}

function succeeded<Result extends { ok: true } | Refused<ApiErrorCode>>(
  step: string,
  result: Result,
): Extract<Result, { ok: true }> {
  if (!result.ok) throw new SeedRefusedError(step, result.code);
  return result as Extract<Result, { ok: true }>;
}

function departmentOf(shift: Shift) {
  return { id: shift.departmentId, venueId: shift.venueId };
}

type CreateSeederArgs = { db: Db; staffLinkKey: Buffer };
type RoleToMove = { id: string; name: string };
type EditShiftArgs = { venue: Venue; weekStart: string; shift: Shift; request: ShiftRequest };
type AddRowArgs = { venue: Venue; department: SeedDepartment; weekStart: string; row: NewRotaRow };

export function createSeeder({ db, staffLinkKey }: CreateSeederArgs) {
  let now = new Date(0);
  let actingUserId = '';
  const clock = { now: () => now };
  const logger = pino({ enabled: false });
  let govUkAnswer: unknown = null;
  const bankHolidays = createBankHolidayService({
    db,
    clock,
    source: { fetchBankHolidays: () => Promise.resolve(govUkAnswer ? { ok: true, body: govUkAnswer } : { ok: false }) },
    logger,
  });
  const createVenueService = createCreateVenueService({ db });
  const recordSignInService = createRecordSignInService({ db });
  const departments = createDepartmentService({ db });
  const addDepartmentService = createAddDepartmentService({ db });
  const updateDepartmentService = createUpdateDepartmentService({ db, clock });
  const setOpeningHoursService = createSetOpeningHoursService({ db, clock });
  const addRoleService = createAddRoleService({ db });
  const moveRoleService = createMoveRoleService({ db });
  const addStaffMemberService = createAddStaffMemberService({ db, staffLinkKey });
  const setStaffMemberRolesService = createSetStaffMemberRolesService({ db });
  const setStaffMemberHoursService = createSetStaffMemberHoursService({ db });
  const archiveStaffMemberService = createArchiveStaffMemberService({ db, clock });
  const staffMembers = createStaffMemberService({ db, staffLinkKey });
  const getStaffLinkService = createGetStaffLinkService({ db, staffMembers });
  const addUnavailableDateService = createAddUnavailableDateService({ db, clock });
  const addUnavailableEveryWeekService = createAddUnavailableEveryWeekService({ db, clock });
  const addSpecialDayService = createAddSpecialDayService({ db, clock });
  const addShiftNeedService = createAddShiftNeedService({ db });
  const addShiftService = createAddShiftService({ db, clock });
  const editShiftService = createEditShiftService({ db, clock });
  const deleteShiftService = createDeleteShiftService({ db, clock });
  const staffLinks = createStaffLinkService({ db });
  const respondToShiftService = createRespondToShiftService({ db, clock });
  const addRow = createAddRowService({ db, clock });
  const publishService = createPublishService({
    db,
    clock,
    staffLinkKey,
    emailSender: { send: () => Promise.resolve({ ok: true }) },
    webUrl: 'http://localhost:5173',
    logger,
  });
  const copyLastWeekService = createCopyLastWeekService({ db, clock });

  return {
    setClock(instant: Date) {
      now = instant;
    },

    async createVenue(owner: SeedOwner, details: CreateVenueRequest) {
      actingUserId = owner.id;
      await recordSignInService({ userId: owner.id, email: owner.email });
      return succeeded('create the Venue', await createVenueService(owner.id, details)).venue;
    },

    async addManager(venue: Venue, manager: SeedOwner) {
      await recordSignInService({ userId: manager.id, email: manager.email });
      await addVenueManager(db, { userId: manager.id, venueId: venue.id });
    },

    async giveDepartmentAccess(manager: SeedOwner, department: SeedDepartment, level: DepartmentAccessLevel) {
      await db.departmentAccess.create({ data: { userId: manager.id, departmentId: department.id, level } });
    },

    putOnPlan(venue: Venue, plan: Plan): Promise<Venue> {
      return db.venue.update({ where: { id: venue.id }, data: { plan } });
    },

    async firstDepartmentOf(venue: Venue): Promise<SeedDepartment> {
      return departments.firstDepartmentOf(venue.id);
    },

    async addDepartment(venue: Venue, department: NewDepartment): Promise<SeedDepartment> {
      const added = succeeded(`add ${department.name}`, await addDepartmentService(venue.id, department));
      return { ...added.department, venueId: venue.id };
    },

    async updateDepartment(department: SeedDepartment, changes: UpdateDepartment) {
      succeeded(`update ${department.name}`, await updateDepartmentService(department, changes));
    },

    setOpeningHours(department: SeedDepartment, hours: OpeningHoursRequest) {
      return setOpeningHoursService(department, hours);
    },

    async addRole(venue: Venue, role: NewRole) {
      return succeeded(`add the ${role.name} Role`, await addRoleService(venue.id, role)).role;
    },

    async moveRole(role: RoleToMove, department: SeedDepartment) {
      const key = { id: role.id, venueId: department.venueId };
      succeeded(`move ${role.name} to ${department.name}`, await moveRoleService(key, { departmentId: department.id }));
    },

    async addStaffMember(venue: Venue, details: StaffMemberDetails) {
      return succeeded(`add ${details.name}`, await addStaffMemberService(venue, details)).staffMember;
    },

    async setRoles(staffMember: StaffMember, staffMemberRoles: StaffMemberRoles) {
      succeeded(`set ${staffMember.name}'s Roles`, await setStaffMemberRolesService(staffMember, staffMemberRoles));
    },

    async setHours(staffMember: StaffMember, hours: StaffMemberHours) {
      succeeded(`set ${staffMember.name}'s Hours`, await setStaffMemberHoursService(staffMember, hours));
    },

    async archive(staffMember: StaffMember) {
      succeeded(`archive ${staffMember.name}`, await archiveStaffMemberService(staffMember));
    },

    async addUnavailableDate(venue: Venue, staffMember: StaffMember, request: UnavailableDateRequest) {
      succeeded(
        `add ${staffMember.name}'s Unavailable Date`,
        await addUnavailableDateService(staffMember, request, venue.timeZone),
      );
    },

    async addUnavailableEveryWeek(venue: Venue, staffMember: StaffMember, request: UnavailableEveryWeekRequest) {
      succeeded(
        `add ${staffMember.name}'s Unavailable every week`,
        await addUnavailableEveryWeekService(staffMember, request, venue.timeZone),
      );
    },

    async addSpecialDay(venue: Venue, request: SpecialDayRequest) {
      succeeded(`add the Special Day on ${request.date}`, await addSpecialDayService(venue, request));
    },

    async addShiftNeed(department: SeedDepartment, request: ShiftNeedRequest) {
      succeeded(
        `add ${department.name}'s Shift Need on weekday ${request.weekday}`,
        await addShiftNeedService(department, request),
      );
    },

    async addSpecialDayOnBankHoliday(venue: Venue, request: SpecialDayRequest, bankHoliday: BankHoliday) {
      const division = { events: [bankHoliday] };
      govUkAnswer = { 'england-and-wales': division, scotland: division, 'northern-ireland': division };
      await bankHolidays.shownTo(venue);
      govUkAnswer = null;
      const added = await addSpecialDayService(venue, request);
      await db.bankHolidayCopy.deleteMany();
      succeeded(`add the Special Day on ${request.date}, the ${bankHoliday.title} Bank Holiday`, added);
    },

    async addShift(venue: Venue, weekStart: string, request: ShiftRequest) {
      return succeeded(
        `add a Shift starting ${request.startsAt}`,
        await addShiftService({ venue, userId: actingUserId, weekStart, request }),
      ).shift;
    },

    async editShift({ venue, weekStart, shift, request }: EditShiftArgs) {
      succeeded(
        `edit the Shift ${shift.id}`,
        await editShiftService({
          venue,
          userId: actingUserId,
          department: departmentOf(shift),
          weekStart,
          shiftId: shift.id,
          request,
        }),
      );
    },

    async deleteShift(weekStart: string, shift: Shift) {
      succeeded(
        `delete the Shift ${shift.id}`,
        await deleteShiftService({
          venueId: shift.venueId,
          userId: actingUserId,
          department: departmentOf(shift),
          weekStart,
          shiftId: shift.id,
        }),
      );
    },

    async publish(venue: Venue, department: SeedDepartment, weekStart: string) {
      succeeded(
        `publish ${department.name}'s Week of ${weekStart}`,
        await publishService({ venue, userId: actingUserId, department, weekStart }),
      );
    },

    async addRow({ venue, department, weekStart, row }: AddRowArgs) {
      succeeded(
        `add a row to ${department.name}'s Week of ${weekStart}`,
        await addRow({ venue, userId: actingUserId, department, weekStart, row }),
      );
    },

    async copyLastWeek(venue: Venue, department: SeedDepartment, weekStart: string) {
      succeeded(
        `copy last Week into ${weekStart}`,
        await copyLastWeekService({ venue, userId: actingUserId, department, weekStart }),
      );
    },

    async addOperatorRecords(venue: Venue, owner: SeedOwner, now: Date) {
      const { usageRecords, errorGroups } = operatorRecordsFor(venue, owner.id, now);
      await db.usageRecord.deleteMany({ where: { userId: owner.id } });
      await db.errorGroup.deleteMany({
        where: { OR: errorGroups.map(({ group: { source, message, screen } }) => ({ source, message, screen })) },
      });
      await db.usageRecord.createMany({ data: usageRecords });
      for (const { group, occurrences } of errorGroups) {
        await db.errorGroup.create({ data: { ...group, occurrences: { create: occurrences } } });
      }
    },

    async respond(shift: Shift, answer: ShiftAnswer) {
      const key = { id: shift.staffMemberId, venueId: shift.venueId };
      const { token } = succeeded('find the Staff Link', await getStaffLinkService(key));
      const { staffMember } = succeeded('open the Staff Link', await staffLinks.staffMemberFor(token));
      succeeded(
        `answer the Shift ${shift.id}`,
        await respondToShiftService(staffMember, shift.id, {
          ...answer,
          shown: {
            startsAt: shift.startsAt.toISOString(),
            endsAt: shift.endsAt.toISOString(),
            untilClose: shift.untilClose,
          },
        }),
      );
    },
  };
}

export type Seeder = ReturnType<typeof createSeeder>;

export type VenueSeed = (seeder: Seeder, owner: SeedOwner, today: string) => Promise<void>;
