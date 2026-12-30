import { closedDayOn, matchShiftNeeds, weekDays } from '@rota-ready/shared';
import type { Venue } from '#src/generated/prisma/client.js';
import type { Db } from '#src/lib/db.js';
import { closesOf } from '#src/modules/until-close/until-close.js';
import { findShiftNeedsOfDepartment, findShiftsOfDepartmentWeek } from '#src/routes/rota/draft/draft-data.js';
import type { DraftDepartment } from './draft-week.js';

type CountUnmetShiftNeedsArguments = { venue: Venue; department: DraftDepartment; weekStart: string };

export async function countUnmetShiftNeeds(db: Db, { venue, department, weekStart }: CountUnmetShiftNeedsArguments) {
  const [shiftNeeds, shifts, departmentClose] = await Promise.all([
    findShiftNeedsOfDepartment(db, department),
    findShiftsOfDepartmentWeek(db, { departmentId: department.id, weekStart }),
    closesOf(db, venue, department.id),
  ]);
  const matched = matchShiftNeeds({
    dates: weekDays(weekStart),
    shiftNeeds,
    departmentClose,
    shifts: shifts.map(({ startsAt, endsAt, ...shift }) => ({
      ...shift,
      startsAt: startsAt.toISOString(),
      endsAt: endsAt.toISOString(),
    })),
  });
  return matched.filter(
    ({ date, shiftNeed, shiftIds }) => !closedDayOn(date, departmentClose) && shiftIds.length < shiftNeed.headcount,
  ).length;
}
