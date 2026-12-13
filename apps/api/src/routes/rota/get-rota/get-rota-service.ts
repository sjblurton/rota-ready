import { closedDayOn, weekDays, type DepartmentClose } from '@rota-ready/shared';
import type { Venue } from '#src/generated/prisma/client.js';
import type { Clock } from '#src/lib/clock.js';
import type { Db, DbClient } from '#src/lib/db.js';
import type { BankHolidayService } from '#src/modules/bank-holidays/bank-holiday-service.js';
import { findActiveDepartments } from '#src/modules/departments/department-data.js';
import { findOrStartRota, findRowsOfRota, type RotaDepartment } from '#src/modules/rotas/rota-data.js';
import { findShiftsOfRota } from '#src/modules/shifts/shift-data.js';
import { findNotifiedShiftsOfRota } from '#src/modules/shift-notifications/shift-notification-data.js';
import { notificationOf } from '#src/modules/shift-notifications/shift-notification.js';
import { closesOf, untilCloseIssue, untilCloseIssueKind, weekClosesOf } from '#src/modules/until-close/until-close.js';
import { findShiftWarnings } from './get-rota-shift-warnings.js';

interface GetRotaServiceDependencies {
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

export function createGetRotaService({ db, clock, bankHolidays }: GetRotaServiceDependencies) {
  return async function getRota(venue: Venue, department: RotaDepartment, weekStart: string) {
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
  };
}

export type GetRotaService = ReturnType<typeof createGetRotaService>;
