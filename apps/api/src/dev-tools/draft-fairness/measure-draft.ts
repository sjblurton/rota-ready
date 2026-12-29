import {
  addDays,
  formatLocalDate,
  formatShiftTimes,
  localDateOf,
  matchShiftNeeds,
  minutesWorked,
  weekDays,
} from '@rota-ready/shared';
import type { Db } from '#src/lib/db.js';
import { isLate } from '#src/modules/comparisons/comparison-of.js';
import { shiftNeedColumns, shiftNeedOf } from '#src/modules/shift-needs/shift-need-data.js';
import { hoursFromMinutes } from '#src/modules/staff-members/weekly-hours.js';
import { closesOf } from '#src/modules/until-close/until-close.js';
import { BIG_DAYS, HISTORY_WEEKS } from './fairness-venue.js';
import { bigDaysOf, fairnessFiguresOf } from './figures.js';

type MeasureDraftArguments = { venueId: string; departmentId: string; weekStart: string };

export async function measureDraft(db: Db, { venueId, departmentId, weekStart }: MeasureDraftArguments) {
  const venue = await db.venue.findUniqueOrThrow({ where: { id: venueId } });
  const departments = await db.department.findMany({ where: { venueId } });
  const closes = new Map(
    await Promise.all(departments.map(async ({ id }) => [id, await closesOf(db, venue, id)] as const)),
  );
  const staff = await db.staffMember.findMany({
    where: { venueId, archivedAt: null, roles: { some: { role: { departmentId } } } },
    orderBy: { name: 'asc' },
  });
  const rows = await db.shift.findMany({
    where: { venueId, deletedAt: null },
    orderBy: [{ startsAt: 'asc' }, { staffMember: { name: 'asc' } }],
    include: { role: true, staffMember: true, rota: true },
  });
  const history = addDays(weekStart, -7 * HISTORY_WEEKS);
  const week = new Set(weekDays(weekStart));
  const shifts = rows.map((shift) => ({
    ...shift,
    person: shift.staffMember.name,
    date: localDateOf(shift.startsAt, venue.timeZone),
    isLate: isLate(shift, closes.get(shift.departmentId)),
  }));
  const recent = shifts.filter(({ date }) => date >= history && date < addDays(weekStart, 7));
  const drafted = shifts.filter(({ date, departmentId: of }) => week.has(date) && of === departmentId);
  const close = closes.get(departmentId);
  if (!close) {
    throw new Error('The drafted Department is missing');
  }
  const needRows = await db.shiftNeed.findMany({ where: { role: { departmentId } }, select: shiftNeedColumns });
  const matched = matchShiftNeeds({
    dates: weekDays(weekStart),
    shiftNeeds: needRows.map(shiftNeedOf),
    departmentClose: close,
    shifts: drafted.map((shift) => ({
      ...shift,
      startsAt: shift.startsAt.toISOString(),
      endsAt: shift.endsAt.toISOString(),
    })),
  });
  const people = staff.map(({ name, targetMinutes }) => ({ name, targetHours: hoursFromMinutes(targetMinutes) }));
  return {
    rota: drafted.map(
      ({ date, startsAt, endsAt, untilClose, role, person }) =>
        `${formatLocalDate(date)} ${formatShiftTimes(startsAt, endsAt, { timeZone: venue.timeZone })}${untilClose ? ' (close)' : ''}, ${role.name}, ${person}, ${String(minutesWorked([{ startsAt, endsAt }]) / 60)} h`,
    ),
    figures: fairnessFiguresOf({ people, shifts: recent, weekStart }),
    bigDays: bigDaysOf({ people, shifts, weekStart, bigDays: BIG_DAYS }),
    shiftNeedsFilled: matched.reduce((total, { shiftIds }) => total + shiftIds.length, 0),
    shiftNeedsWanted: matched.reduce((total, { shiftNeed }) => total + shiftNeed.headcount, 0),
  };
}
