import {
  apiErrorCode,
  type ApiErrorCode,
  type BankHoliday,
  type CreateVenueRequest,
  type NewDepartment,
  type NewRole,
  type NewRotaRow,
  type OpeningHoursRequest,
  type Plan,
  type ShiftRequest,
  type ShiftNeedRequest,
  type SpecialDayRequest,
  type StaffMemberDetails,
  type StaffMemberHours,
  type StaffMemberRoles,
  type UnavailableDateRequest,
  type UnavailableEveryWeekRequest,
  type UpdateDepartment,
} from '@rota-ready/shared';
import { pino } from 'pino';
import type { Shift, StaffMember, Venue } from '#src/generated/prisma/client.js';
import type { Db } from '#src/lib/db.js';
import { createSpecialDay } from '#src/modules/special-days/special-day-data.js';
import { changeHoursOf, freeDateOrRefuse, shown } from '#src/modules/special-days/special-day-service.js';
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
import { createConfirmShownShiftsService } from '#src/routes/staff-links/confirm-shown-shifts/confirm-shown-shifts-service.js';
import { createSetCoverRequestService } from '#src/routes/staff-links/set-cover-request/set-cover-request-service.js';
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

type Failed = { ok: false; code: ApiErrorCode };

function didSucceed<Result extends Failed | { ok: true }>(result: Result): result is Extract<Result, { ok: true }> {
  return result.ok;
}

function refusalCodeOf(result: Failed | { ok: true }) {
  if (result.ok) {
    throw new Error('A result that succeeded has no refusal code');
  }
  return result.code;
}

function succeeded<Result extends Failed | { ok: true }>(step: string, result: Result) {
  if (didSucceed(result)) {
    return result;
  }
  throw new SeedRefusedError(step, refusalCodeOf(result));
}

function departmentOf(shift: Shift) {
  return { id: shift.departmentId, venueId: shift.venueId };
}

type CreateSeederArguments = { db: Db; staffLinkKey: Buffer };
type RoleToMove = { id: string; name: string };
type EditShiftArguments = { venue: Venue; weekStart: string; shift: Shift; request: ShiftRequest };
type AddRowArguments = { venue: Venue; department: SeedDepartment; weekStart: string; row: NewRotaRow };

function shownTimesOf({ startsAt, endsAt, untilClose }: Shift) {
  return { startsAt: startsAt.toISOString(), endsAt: endsAt.toISOString(), untilClose };
}

export function createSeeder({ db, staffLinkKey }: CreateSeederArguments) {
  let now = new Date(0);
  let actingUserId = '';
  let builtVenueId: string | null = null;
  const clock = { now: () => now };
  const logger = pino({ enabled: false });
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
  const confirmShownShiftsService = createConfirmShownShiftsService({ db, clock });
  const setCoverRequestService = createSetCoverRequestService({ db, clock });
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

  async function staffLinkHolderOf(shift: Shift) {
    const key = { id: shift.staffMemberId, venueId: shift.venueId };
    const { token } = succeeded('find the Staff Link', await getStaffLinkService(key));
    return succeeded('open the Staff Link', await staffLinks.staffMemberFor(token)).staffMember;
  }

  return {
    venueBuilt() {
      return builtVenueId;
    },

    setClock(instant: Date) {
      now = instant;
    },

    async createVenue(owner: SeedOwner, details: CreateVenueRequest) {
      actingUserId = owner.id;
      await recordSignInService({ userId: owner.id, email: owner.email });
      const { venue } = succeeded('create the Venue', await createVenueService(owner.id, details));
      builtVenueId = venue.id;
      return venue;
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
      const { date, note, periods, departments, repeatsEveryYear } = request;
      const toSave = { date, note, periods, departments, repeatsEveryYear, followsBankHoliday: bankHoliday.title };
      const added = await changeHoursOf(db, {
        clock,
        venue,
        change: async (tx) => {
          const taken = await freeDateOrRefuse(tx, { venue, toSave });
          if (taken) {
            return taken;
          }
          const specialDay = await createSpecialDay(tx, { venue, toSave });
          return { ok: true as const, specialDay: await shown(tx, { clock, venue, specialDay }) };
        },
      });
      succeeded(`add the Special Day on ${request.date}, the ${bankHoliday.title} Bank Holiday`, added);
    },

    async addShift(venue: Venue, weekStart: string, request: ShiftRequest) {
      return succeeded(
        `add a Shift starting ${request.startsAt}`,
        await addShiftService({ venue, userId: actingUserId, weekStart, request, limit: null }),
      ).shift;
    },

    async editShift({ venue, weekStart, shift, request }: EditShiftArguments) {
      succeeded(
        `edit the Shift ${shift.id}`,
        await editShiftService({
          venue,
          userId: actingUserId,
          department: departmentOf(shift),
          weekStart,
          shiftId: shift.id,
          request,
          saveCheck: {},
          limit: null,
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
          saveCheck: {},
        }),
      );
    },

    async publish(venue: Venue, department: SeedDepartment, weekStart: string) {
      succeeded(
        `publish ${department.name}'s Week of ${weekStart}`,
        await publishService({ venue, userId: actingUserId, department, weekStart }),
      );
    },

    async addRow({ venue, department, weekStart, row }: AddRowArguments) {
      succeeded(
        `add a row to ${department.name}'s Week of ${weekStart}`,
        await addRow({ venue, userId: actingUserId, department, weekStart, row, limit: null }),
      );
    },

    async copyLastWeek(venue: Venue, department: SeedDepartment, weekStart: string) {
      succeeded(
        `copy last Week into ${weekStart}`,
        await copyLastWeekService({ venue, userId: actingUserId, department, weekStart }),
      );
    },

    async markSeen(shift: Shift) {
      const { id: staffMemberId, venueId } = await staffLinkHolderOf(shift);
      const confirmedShiftIds = await confirmShownShiftsService({
        staffMemberId,
        venueId,
        shifts: [{ shiftId: shift.id, shown: shownTimesOf(shift) }],
      });
      if (!confirmedShiftIds.includes(shift.id)) {
        throw new SeedRefusedError(`mark the Shift ${shift.id} Seen`, apiErrorCode.shift_changed);
      }
    },

    async askForCover(shift: Shift, reason: string) {
      succeeded(
        `ask for cover on the Shift ${shift.id}`,
        await setCoverRequestService(await staffLinkHolderOf(shift), shift.id, {
          asking: true,
          reason,
          shown: shownTimesOf(shift),
        }),
      );
    },
  };
}

export type Seeder = ReturnType<typeof createSeeder>;
