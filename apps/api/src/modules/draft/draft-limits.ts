import { addDays, localDateOf, zonedTimeToUtc } from '@rota-ready/shared';
import { RotaStatus } from '#src/generated/prisma/client.js';
import type { DbClient } from '#src/lib/db.js';
import { localDateColumn } from '#src/lib/local-date-column.js';
import type { DepartmentKey } from '#src/modules/departments/department-data.js';
import { ofActiveRoleIn } from '#src/modules/shift-needs/shift-need-data.js';

const DAYS_TO_NEXT_MONTH = 31;

export const DRAFT_IN_PROGRESS_FOR_MS = 10 * 60 * 1000;

export function calendarMonthOf(now: Date, timeZone: string) {
  const firstDay = `${localDateOf(now, timeZone).slice(0, 7)}-01`;
  const nextFirstDay = `${addDays(firstDay, DAYS_TO_NEXT_MONTH).slice(0, 7)}-01`;
  return {
    from: zonedTimeToUtc({ localDate: firstDay, time: '00:00', timeZone }),
    to: zonedTimeToUtc({ localDate: nextFirstDay, time: '00:00', timeZone }),
  };
}

type CountDraftsOfVenueBetweenArguments = { venueId: string; from: Date; to: Date };

export function countDraftsOfVenueBetween(db: DbClient, { venueId, from, to }: CountDraftsOfVenueBetweenArguments) {
  return db.draftRun.count({ where: { venueId, retryOfId: null, startedAt: { gte: from, lt: to } } });
}

export async function hasDraftCover(db: DbClient, department: DepartmentKey, weekStart: string) {
  const shiftNeed = await db.shiftNeed.findFirst({ where: ofActiveRoleIn(department), select: { id: true } });
  if (shiftNeed) {
    return true;
  }
  const publishedWeek = await db.rota.findFirst({
    where: {
      departmentId: department.id,
      status: RotaStatus.published,
      weekStart: { lt: localDateColumn(weekStart) },
      shifts: { some: { deletedAt: null } },
    },
    select: { id: true },
  });
  return publishedWeek !== null;
}

type FindDraftRunInProgressArguments = { departmentId: string; weekStart: string; startedAfter: Date };

export function findDraftRunInProgress(
  db: DbClient,
  { departmentId, weekStart, startedAfter }: FindDraftRunInProgressArguments,
) {
  return db.draftRun.findFirst({
    where: { departmentId, weekStart: localDateColumn(weekStart), outcome: null, startedAt: { gt: startedAfter } },
    select: { id: true },
  });
}
