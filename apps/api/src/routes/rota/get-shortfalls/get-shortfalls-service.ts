import { formatTime, unmetShiftNeeds, weekDays, type ShiftNeedShortfall } from '@rota-ready/shared';
import { setTimeout as sleep } from 'node:timers/promises';
import type { Venue } from '#src/generated/prisma/client.js';
import type { Clock } from '#src/lib/clock.js';
import type { Db } from '#src/lib/db.js';
import { reply } from '#src/contracts/endpoint.js';
import { DRAFT_IN_PROGRESS_FOR_MS, findDraftRunInProgress } from '#src/modules/draft/draft-limits.js';
import type { RotaDepartment } from '#src/modules/rotas/rota-data.js';
import { closesOf } from '#src/modules/until-close/until-close.js';
import { findShiftNeedsWithRole, findShiftsOfDepartmentWeek } from './get-shortfalls-data.js';

const SAVING_CHECK_MS = 100;
const SAVING_CHECKS = 100;

type CreateGetShortfallsServiceArguments = { db: Db; clock: Clock };

type WaitForDraftToSaveArguments = { departmentId: string; weekStart: string };

export function createGetShortfallsService({ db, clock }: CreateGetShortfallsServiceArguments) {
  async function waitForDraftToSave({ departmentId, weekStart }: WaitForDraftToSaveArguments) {
    const startedAfter = new Date(clock.now().getTime() - DRAFT_IN_PROGRESS_FOR_MS);
    for (let checks = 0; checks < SAVING_CHECKS; checks += 1) {
      if (!(await findDraftRunInProgress(db, { departmentId, weekStart, startedAfter }))) {
        return;
      }
      await sleep(SAVING_CHECK_MS);
    }
  }

  return async function getShortfalls(venue: Venue, department: RotaDepartment, weekStart: string) {
    await waitForDraftToSave({ departmentId: department.id, weekStart });
    const [shiftNeeds, shifts, departmentClose] = await Promise.all([
      findShiftNeedsWithRole(db, department),
      findShiftsOfDepartmentWeek(db, { departmentId: department.id, weekStart }),
      closesOf(db, venue, department.id),
    ]);
    const roleOf = new Map(shiftNeeds.map(({ id, role }) => [id, role]));
    const unmet = unmetShiftNeeds({
      dates: weekDays(weekStart),
      shiftNeeds,
      departmentClose,
      shifts: shifts.map(({ startsAt, endsAt, ...shift }) => ({
        ...shift,
        startsAt: startsAt.toISOString(),
        endsAt: endsAt.toISOString(),
      })),
    });
    const shortfalls: ShiftNeedShortfall[] = unmet.map(({ shiftNeed, date, startsAt, short }) => ({
      shiftNeedId: shiftNeed.id,
      date,
      role: roleOf.get(shiftNeed.id) ?? '',
      startTime: formatTime(startsAt, { timeZone: venue.timeZone }),
      endTime: shiftNeed.endTime,
      short,
    }));
    return reply(shortfalls);
  };
}

export type GetShortfallsService = ReturnType<typeof createGetShortfallsService>;
