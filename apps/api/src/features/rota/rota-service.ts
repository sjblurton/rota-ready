import {
  apiErrorCode,
  closedDayOn,
  weekDays,
  weekStartOf,
  type DepartmentClose,
  type NewRotaRow,
} from '@rota-ready/shared';
import { RotaStatus, type Venue } from '#src/generated/prisma/client.js';
import type { Clock } from '#src/lib/clock.js';
import type { Db, DbClient } from '#src/lib/db.js';
import { refuse, type Refused } from '#src/lib/service-result.js';
import type { BankHolidayService } from '#src/features/bank-holidays/bank-holiday-service.js';
import {
  addRotaRows,
  deleteRotaRow,
  findOrStartRota,
  findRowsOfRota,
  findRotaOfWeek,
  findRotasOfWeek,
  hasRotaRow,
  lockRotaUntilCommit,
  type RotaDepartment,
} from './rota-data.js';
import { findActiveDepartments } from '#src/features/departments/department-data.js';
import { findLiveShiftsOfStaffMemberOnRota, findShiftsOfRota } from './shift-data.js';
import { deleteShift } from './shift-deletion.js';
import { findShiftWarnings } from './shift-warnings.js';
import { closesOf, untilCloseIssue, untilCloseIssueKind, weekClosesOf } from './until-close.js';
import { findNotifiedShiftsOfRota } from './shift-notification-data.js';
import { notificationOf } from './shift-notification.js';
import { addStaffMemberRole, lockActiveStaffMemberUntilCommit } from '#src/features/staff-members/staff-member-data.js';
import { findActiveRole } from '#src/features/roles/role-data.js';

export interface RotaServiceDependencies {
  db: Db;
  clock: Clock;
  bankHolidays: BankHolidayService;
}

function closedDatesIn(weekStart: string, departmentClose: DepartmentClose): string[] {
  return weekDays(weekStart).filter((day) => closedDayOn(day, departmentClose) !== null);
}

export type RotaCloses = { departmentId: string } & ReturnType<typeof weekClosesOf>;

async function closesOfOtherDepartments(db: DbClient, venue: Venue, departmentId: string) {
  const others = (await findActiveDepartments(db, venue.id)).filter(({ id }) => id !== departmentId);
  return Promise.all(others.map(async ({ id }) => ({ departmentId: id, close: await closesOf(db, venue, id) })));
}

export function createRotaService({ db, clock, bankHolidays }: RotaServiceDependencies) {
  return {
    async statuses(venue: Venue, weekStart: string) {
      const [departments, rotas] = await Promise.all([
        findActiveDepartments(db, venue.id),
        findRotasOfWeek(db, venue.id, weekStart),
      ]);
      return departments.map(({ id }) => ({
        departmentId: id,
        status: rotas.find(({ departmentId }) => departmentId === id)?.status ?? RotaStatus.draft,
      }));
    },

    async get(venue: Venue, department: RotaDepartment, weekStart: string) {
      const rota = await findOrStartRota(db, department, weekStart);
      const [rows, shifts, notified, departmentClose, bankHolidaysInWeek, otherCloses] = await Promise.all([
        findRowsOfRota(db, rota.id),
        findShiftsOfRota(db, rota.id),
        findNotifiedShiftsOfRota(db, rota.id),
        closesOf(db, venue, department.id),
        bankHolidays.inWeek(venue, weekStart),
        closesOfOtherDepartments(db, venue, department.id),
      ]);
      const now = clock.now();
      return {
        rota,
        rows,
        ...(await findShiftWarnings(db, { venue, rota, weekStart, staffMemberIdsOnRota: rows, shifts })),
        shifts: shifts.map((shift) => {
          const issue = untilCloseIssue(shift, departmentClose, now);
          return {
            shift,
            noCloseTime: issue === untilCloseIssueKind.no_close,
            notFollowingClose: issue === untilCloseIssueKind.not_following_close,
          };
        }),
        removedShifts: notified.flatMap((shift) => {
          const { removedFrom } = notificationOf(shift, rota.status);
          return removedFrom ? [{ id: shift.id, ...removedFrom }] : [];
        }),
        closedDates: closedDatesIn(weekStart, departmentClose),
        bankHolidays: bankHolidaysInWeek,
        closes: [{ departmentId: department.id, close: departmentClose }, ...otherCloses].map(
          ({ departmentId, close }) => ({ departmentId, ...weekClosesOf(weekStart, close) }),
        ),
      };
    },

    async addRow(
      venue: Venue,
      department: RotaDepartment,
      weekStart: string,
      { staffMemberId, roleId }: NewRotaRow,
    ): Promise<{ ok: true } | Refused<'not_found'>> {
      return db.$transaction(async (tx) => {
        if (!(await lockActiveStaffMemberUntilCommit(tx, { id: staffMemberId, venueId: venue.id }))) {
          return refuse(apiErrorCode.not_found);
        }
        if (roleId && (await findActiveRole(tx, venue.id, roleId))?.departmentId !== department.id) {
          return refuse(apiErrorCode.not_found);
        }
        const rota = await findOrStartRota(tx, department, weekStart);
        await addRotaRows(tx, rota.id, [staffMemberId]);
        if (roleId) await addStaffMemberRole(tx, staffMemberId, roleId);
        return { ok: true as const };
      });
    },

    async removeRow(
      venue: Venue,
      department: RotaDepartment,
      weekStart: string,
      staffMemberId: string,
    ): Promise<{ ok: true } | Refused<'not_found' | 'rota_week_ended' | 'rota_row_shift_started'>> {
      const rota = await findRotaOfWeek(db, department.id, weekStart);
      if (!rota) return refuse(apiErrorCode.not_found);
      return db.$transaction(async (tx) => {
        await lockRotaUntilCommit(tx, rota.id);
        if (!(await lockActiveStaffMemberUntilCommit(tx, { id: staffMemberId, venueId: venue.id }))) {
          return refuse(apiErrorCode.not_found);
        }
        if (!(await hasRotaRow(tx, rota.id, staffMemberId))) return refuse(apiErrorCode.not_found);
        const now = clock.now();
        if (weekStart < weekStartOf(now, venue.timeZone)) return refuse(apiErrorCode.rota_week_ended);
        const shifts = await findLiveShiftsOfStaffMemberOnRota(tx, rota.id, staffMemberId);
        if (shifts.some(({ startsAt }) => startsAt <= now)) return refuse(apiErrorCode.rota_row_shift_started);
        for (const shift of shifts) await deleteShift(tx, shift, now);
        await deleteRotaRow(tx, rota.id, staffMemberId);
        return { ok: true as const };
      });
    },
  };
}

export type RotaService = ReturnType<typeof createRotaService>;
