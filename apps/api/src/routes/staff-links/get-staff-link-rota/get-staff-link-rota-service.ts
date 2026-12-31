import { apiErrorCode, rotaStatus, weekStartOf, type StaffLinkRotaRef } from '@rota-ready/shared';
import { RotaStatus } from '#src/generated/prisma/client.js';
import type { Clock } from '#src/lib/clock.js';
import type { Db } from '#src/lib/db.js';
import { refuse } from '#src/lib/service-result.js';
import type { BankHolidayService } from '#src/modules/bank-holidays/bank-holiday-service.js';
import { findRotaOfWeek } from '#src/modules/rotas/rota-data.js';
import { findLiveAndNotifiedShiftsOfRota } from '#src/modules/shift-notifications/shift-notification-data.js';
import { lastSentVersionOf, roleShownWith } from '#src/modules/shift-notifications/shift-notification.js';
import type { LinkedStaffMember } from '#src/modules/staff-links/staff-link-service.js';
import { findStaffMemberNames } from '#src/modules/staff-members/staff-member-data.js';
import { closedDatesIn, closesOf } from '#src/modules/until-close/until-close.js';
import { findDepartmentWorkedBy, findRoleHolders, type RoleHolder } from './get-staff-link-rota-data.js';

type CreateGetStaffLinkRotaServiceArguments = { db: Db; clock: Clock; bankHolidays: BankHolidayService };

function personFrom({ id, name, usualRoleId, roles }: RoleHolder) {
  const role = roles.find(({ role }) => role.id === usualRoleId) ?? roles[0];
  return { id, name, role: role?.role.name ?? null };
}

export function createGetStaffLinkRotaService({ db, clock, bankHolidays }: CreateGetStaffLinkRotaServiceArguments) {
  async function sentShiftsOf(rotaId: string) {
    const saved = await findLiveAndNotifiedShiftsOfRota(db, rotaId);
    return saved.flatMap((shift) => lastSentVersionOf(shift) ?? []);
  }

  async function peopleOf(staffMember: LinkedStaffMember, departmentId: string, onShiftIds: string[]) {
    const { id: ownId, venueId } = staffMember;
    const roleHolders = await findRoleHolders(db, { venueId, departmentId });
    const holders = roleHolders.map(personFrom);
    const holderIds = new Set(holders.map(({ id }) => id));
    const others = await findStaffMemberNames(
      db,
      venueId,
      onShiftIds.filter((id) => !holderIds.has(id)),
    );
    return [...holders, ...others.map((other) => ({ ...other, role: null }))].toSorted(
      (a, b) => Number(b.id === ownId) - Number(a.id === ownId) || a.name.localeCompare(b.name),
    );
  }

  return async function getStaffLinkRota(
    staffMember: LinkedStaffMember,
    { departmentId, weekStart }: StaffLinkRotaRef,
  ) {
    const { id: staffMemberId, venueId, venue } = staffMember;
    if (weekStart < weekStartOf(clock.now(), venue.timeZone)) {
      return refuse(apiErrorCode.not_found);
    }
    const department = await findDepartmentWorkedBy(db, { venueId, staffMemberId, departmentId });
    if (!department) {
      return refuse(apiErrorCode.not_found);
    }
    const rota = await findRotaOfWeek(db, { departmentId, weekStart });
    if (rota?.status !== RotaStatus.published) {
      const nothing = { staff: [], shifts: [], closedDates: [], bankHolidays: [] };
      return { ok: true as const, rota: { status: rotaStatus.draft, ...nothing } };
    }
    const [shifts, departmentClose, bankHolidaysInWeek] = await Promise.all([
      sentShiftsOf(rota.id),
      closesOf(db, venue, departmentId),
      bankHolidays.inWeek(venue, weekStart),
    ]);
    return {
      ok: true as const,
      rota: {
        status: rotaStatus.published,
        staff: await peopleOf(staffMember, departmentId, [...new Set(shifts.map((shift) => shift.staffMemberId))]),
        shifts: shifts.map((shown) => ({
          id: shown.id,
          staffMemberId: shown.staffMemberId,
          startsAt: shown.startsAt.toISOString(),
          endsAt: shown.endsAt.toISOString(),
          untilClose: shown.untilClose,
          role: roleShownWith(shown),
        })),
        closedDates: closedDatesIn(weekStart, departmentClose),
        bankHolidays: bankHolidaysInWeek,
      },
    };
  };
}

export type GetStaffLinkRotaService = ReturnType<typeof createGetStaffLinkRotaService>;
