import { rotaStatus } from '@rota-ready/shared';
import { randomUUID } from 'node:crypto';
import type { Rota, Venue } from '#src/generated/prisma/client.js';
import type { Clock } from '#src/lib/clock.js';
import type { Db, DbClient } from '#src/lib/db.js';
import type { BankHolidayService } from '#src/modules/bank-holidays/bank-holiday-service.js';
import { findActiveDepartments, findArchivedDepartmentName } from '#src/modules/departments/department-data.js';
import { findStaffMemberIdsOfDepartment } from '#src/modules/staff-members/staff-member-data.js';
import {
  findRotaOfWeek,
  findRowsOfRota,
  startingStaffOf,
  weekStartDate,
  type RotaDepartment,
} from '#src/modules/rotas/rota-data.js';
import { findShiftsOfRota, hasShiftsBeforeWeek } from '#src/modules/shifts/shift-data.js';
import { findNotifiedShiftsOfRota } from '#src/modules/shift-notifications/shift-notification-data.js';
import { notificationOf } from '#src/modules/shift-notifications/shift-notification.js';
import {
  closedDatesIn,
  closesOf,
  specialDaysIn,
  untilCloseIssue,
  untilCloseIssueKind,
  weekClosesOf,
} from '#src/modules/until-close/until-close.js';
import { findShiftWarnings } from '#src/routes/rota/get-rota/service-utils/get-rota-shift-warnings.js';

interface GetRotaServiceDependencies {
  db: Db;
  clock: Clock;
  bankHolidays: BankHolidayService;
}

export type RotaCloses = { departmentId: string } & ReturnType<typeof weekClosesOf>;

async function closesOfOtherDepartments(db: DbClient, venue: Venue, departmentId: string) {
  const departments = await findActiveDepartments(db, venue.id);
  const others = departments.filter(({ id }) => id !== departmentId);
  return Promise.all(others.map(async ({ id }) => ({ departmentId: id, close: await closesOf(db, venue, id) })));
}

type ReadRotaArguments = { department: RotaDepartment; weekStart: string; now: Date };

async function readRota(db: DbClient, { department, weekStart, now }: ReadRotaArguments) {
  const saved = await findRotaOfWeek(db, { departmentId: department.id, weekStart });
  if (saved) {
    return { rota: saved, rows: await findRowsOfRota(db, saved.id), isSaved: true as const };
  }
  const unsaved: Rota = {
    id: randomUUID(),
    venueId: department.venueId,
    departmentId: department.id,
    weekStart: weekStartDate(weekStart),
    status: rotaStatus.draft,
    publishedAt: null,
    createdAt: now,
  };
  return { rota: unsaved, rows: await startingStaffOf(db, department, weekStart), isSaved: false as const };
}

type UnavailableForManagerArguments = {
  department: RotaDepartment;
  rows: string[];
  unavailable: Awaited<ReturnType<typeof findShiftWarnings>>['unavailable'];
};

async function unavailableForManager(db: DbClient, { department, rows, unavailable }: UnavailableForManagerArguments) {
  const shown = new Set([...rows, ...(await findStaffMemberIdsOfDepartment(db, department.id))]);
  const isOfShown = ({ staffMemberId }: { staffMemberId: string }) => shown.has(staffMemberId);
  const dates = unavailable.dates.filter(isOfShown).map((date) => ({ ...date, note: null }));
  return { dates, everyWeek: unavailable.everyWeek.filter(isOfShown) };
}

type GetRotaArguments = { weekStart: string; isForManager: boolean };

export function createGetRotaService({ db, clock, bankHolidays }: GetRotaServiceDependencies) {
  return async function getRota(
    venue: Venue,
    department: RotaDepartment,
    { weekStart, isForManager }: GetRotaArguments,
  ) {
    const now = clock.now();
    const { rota, rows, isSaved } = await readRota(db, { department, weekStart, now });
    const [shifts, notified, departmentClose, bankHolidaysInWeek, otherCloses, hasEarlierShifts, archivedDepartment] =
      await Promise.all([
        isSaved ? findShiftsOfRota(db, rota.id) : [],
        isSaved ? findNotifiedShiftsOfRota(db, rota.id) : [],
        closesOf(db, venue, department.id),
        bankHolidays.inWeek(venue, weekStart),
        isForManager ? [] : closesOfOtherDepartments(db, venue, department.id),
        hasShiftsBeforeWeek(db, { departmentId: department.id, weekStart }),
        findArchivedDepartmentName(db, department),
      ]);
    const warnings = await findShiftWarnings(db, { venue, rota, weekStart, staffMemberIdsOnRota: rows, shifts });
    return {
      rota,
      rows,
      ...warnings,
      ...(isForManager && {
        unavailable: await unavailableForManager(db, { department, rows, unavailable: warnings.unavailable }),
      }),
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
      hasEarlierShifts,
      archivedDepartment,
      closedDates: closedDatesIn(weekStart, departmentClose),
      bankHolidays: bankHolidaysInWeek,
      specialDays: specialDaysIn(weekStart, departmentClose),
      closes: [{ departmentId: department.id, close: departmentClose }, ...otherCloses].map(
        ({ departmentId, close }) => ({ departmentId, ...weekClosesOf(weekStart, close) }),
      ),
    };
  };
}

export type GetRotaService = ReturnType<typeof createGetRotaService>;
