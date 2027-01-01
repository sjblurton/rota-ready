import { rotaStatus, rotaViewSchema } from '@rota-ready/shared';
import type { Venue } from '#src/generated/prisma/client.js';
import type { Clock } from '#src/lib/clock.js';
import type { Db } from '#src/lib/db.js';
import type { BankHolidayService } from '#src/modules/bank-holidays/bank-holiday-service.js';
import { findArchivedDepartmentName } from '#src/modules/departments/department-data.js';
import { findRotaOfWeek, type RotaDepartment } from '#src/modules/rotas/rota-data.js';
import { findLiveAndNotifiedShiftsOfRota } from '#src/modules/shift-notifications/shift-notification-data.js';
import { lastSentVersionOf, roleShownWith } from '#src/modules/shift-notifications/shift-notification.js';
import { findStaffMemberNames } from '#src/modules/staff-members/staff-member-data.js';
import { answerFields } from '#src/modules/shifts/shift-response.js';
import { closedDatesIn, closesOf, specialDaysIn } from '#src/modules/until-close/until-close.js';

interface GetPublishedRotaServiceDependencies {
  db: Db;
  clock: Clock;
  bankHolidays: BankHolidayService;
}

export function createGetPublishedRotaService({ db, clock, bankHolidays }: GetPublishedRotaServiceDependencies) {
  return async function getPublishedRota(venue: Venue, department: RotaDepartment, weekStart: string) {
    const [rota, archivedDepartment] = await Promise.all([
      findRotaOfWeek(db, { departmentId: department.id, weekStart }),
      findArchivedDepartmentName(db, department),
    ]);
    if (rota?.status !== rotaStatus.published) {
      return rotaViewSchema.parse({
        weekStart,
        status: rotaStatus.draft,
        staff: [],
        shifts: [],
        closedDates: [],
        bankHolidays: [],
        specialDays: [],
        archivedDepartment,
      });
    }
    const now = clock.now();
    const [saved, departmentClose, bankHolidaysInWeek] = await Promise.all([
      findLiveAndNotifiedShiftsOfRota(db, rota.id),
      closesOf(db, venue, department.id),
      bankHolidays.inWeek(venue, weekStart),
    ]);
    const lastSent = saved.flatMap((shift) => lastSentVersionOf(shift) ?? []);
    const staff = await findStaffMemberNames(db, venue.id, [
      ...new Set(lastSent.map(({ staffMemberId }) => staffMemberId)),
    ]);
    return rotaViewSchema.parse({
      weekStart,
      status: rotaStatus.published,
      staff,
      shifts: lastSent.map((shown) => {
        const { id, staffMemberId, startsAt, endsAt, untilClose } = shown;
        const hasStarted = startsAt <= now;
        const { response, coverRequest } = answerFields(shown, hasStarted);
        return {
          id,
          staffMemberId,
          startsAt: startsAt.toISOString(),
          endsAt: endsAt.toISOString(),
          untilClose,
          role: roleShownWith(shown),
          response,
          coverRequest,
          started: hasStarted,
        };
      }),
      closedDates: closedDatesIn(weekStart, departmentClose),
      bankHolidays: bankHolidaysInWeek,
      specialDays: specialDaysIn(weekStart, departmentClose),
      archivedDepartment,
    });
  };
}

export type GetPublishedRotaService = ReturnType<typeof createGetPublishedRotaService>;
