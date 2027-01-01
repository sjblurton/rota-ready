import {
  addDays,
  closedDayOn,
  formatLocalDate,
  MOST_DAYS_A_WEEK,
  SHARE_HISTORY_WEEKS,
  shareKind,
  timeChangeKind,
  weekDays,
  type DepartmentClose,
  type FairShare,
  type TimeBalance,
  type WorkDays,
} from '@rota-ready/shared';
import { duration } from './draft-duration.js';

const ROUNDED_TO_MINUTES = 30;
const FEWEST_DAYS_IN_A_ROW_TO_MENTION = 3;

export type DraftTimeBalance = TimeBalance & { isAcrossDepartments: boolean; maximumMinutes: number | null };

const toNearestStep = (minutes: number) => Math.round(minutes / ROUNDED_TO_MINUTES) * ROUNDED_TO_MINUTES;

const about = (minutes: number) => `about ${duration(toNearestStep(minutes))}`;

function aboutAim({ aimMinutes, maximumMinutes }: DraftTimeBalance) {
  const nearest = toNearestStep(aimMinutes);
  const isOverMaximum = maximumMinutes !== null && nearest > maximumMinutes;
  return `about ${duration(isOverMaximum ? nearest - ROUNDED_TO_MINUTES : nearest)}`;
}

function daysPhrase({ isAwayThisWeek, isAcrossDepartments, usualDays, aimMinutes, dayMinutes }: DraftTimeBalance) {
  if (isAwayThisWeek || isAcrossDepartments || usualDays === 0) {
    return '';
  }
  const days = Math.min(usualDays - 1, Math.ceil(aimMinutes / dayMinutes));
  return `, ${days} ${days === 1 ? 'day' : 'days'} rather than the usual ${usualDays}`;
}

type ChangeText = (balance: DraftTimeBalance, changeMinutes: number) => string;

const changeTexts: Record<NonNullable<TimeBalance['change']>['kind'], ChangeText> = {
  [timeChangeKind.full_day_off]: (balance, minutes) =>
    `${about(balance.balanceMinutes)} over. Owed a full day off (${duration(minutes)}): aim for ${aboutAim(balance)} this Week${daysPhrase(balance)}.`,
  [timeChangeKind.half_day]: (balance, minutes) =>
    `${about(balance.balanceMinutes)} over. Owed a half day (${duration(minutes)}): aim for ${aboutAim(balance)} this Week, with one Shift ${duration(minutes)} shorter.`,
  [timeChangeKind.extra_shift]: (balance) =>
    `${about(-balance.balanceMinutes)} short. Room for one more Shift: aim for ${aboutAim(balance)} this Week.`,
  [timeChangeKind.longer_shifts]: (balance, minutes) =>
    `${about(-balance.balanceMinutes)} short. Later finishes, ${about(minutes)} more in all: aim for ${aboutAim(balance)} this Week.`,
};

function timeText(balance: DraftTimeBalance) {
  const { change, isAwayThisWeek } = balance;
  if (change) {
    return changeTexts[change.kind](balance, Math.abs(change.minutes));
  }
  if (!isAwayThisWeek) {
    return null;
  }
  return `Unavailable on dates this Week: aim for ${aboutAim(balance)}.`;
}

const weekendDayNames = { [shareKind.saturday]: 'Saturday', [shareKind.sunday]: 'Sunday' };

type ShareTextArguments = { share: FairShare; isOwedTimeOff: boolean; hasNote: boolean };

function shareText({ share, isOwedTimeOff, hasNote }: ShareTextArguments) {
  const { kind, isOver, worked, weeks, fairly } = share;
  const noteFirst = hasNote
    ? ' Read their note in <staff_notes> first: where it says they work these, it wins and they keep them.'
    : '';
  const swap = isOwedTimeOff ? '' : ' Swap it for another Shift, so they keep as many as past Weeks would give them.';
  if (kind === shareKind.late) {
    const done = `Worked ${String(worked)} Late Shifts in the last ${String(SHARE_HISTORY_WEEKS)} Weeks, where a fair share is about ${String(Math.round(fairly))}`;
    return isOver
      ? `${done}: give one of theirs this Week to somebody due one.${swap}${noteFirst}`
      : `${done}: due one that somebody over their share would otherwise work.`;
  }
  const day = weekendDayNames[kind];
  const done = `Worked ${String(worked)} of the last ${String(weeks)} ${day}s`;
  return isOver
    ? `${done}, more than their share: leave them off this ${day} where somebody else can do it.${swap}${noteFirst}`
    : `${done}, less than their share: due this ${day}.`;
}

function sixthDayBarredText({ isSixthDayBarred, lastWeekDays, nextWeekDays }: WorkDays) {
  if (!isSixthDayBarred) {
    return null;
  }
  const heavy =
    lastWeekDays > MOST_DAYS_A_WEEK
      ? `Worked ${String(lastWeekDays)} days last Week`
      : `Already has ${String(nextWeekDays)} days next Week`;
  return `${heavy}: at most ${String(MOST_DAYS_A_WEEK)} days this Week. Rota Ready skips a sixth, so leave a Shift uncovered rather than give them one, and name that Shift in your reply.`;
}

type SixthDayOwedTextArguments = { sixthDaysOwed: number; timeBalance: DraftTimeBalance | null };

function sixthDayOwedText({ sixthDaysOwed, timeBalance }: SixthDayOwedTextArguments) {
  const isHoursLineEnough = Boolean(timeBalance?.change) || Boolean(timeBalance?.isAwayThisWeek);
  if (sixthDaysOwed === 0 || isHoursLineEnough) {
    return null;
  }
  const usualDays = Math.min(MOST_DAYS_A_WEEK, timeBalance?.usualDays || MOST_DAYS_A_WEEK);
  const days = usualDays - 1;
  return days > 0
    ? `Owed a day off for a sixth day worked: give them ${String(days)} ${days === 1 ? 'day' : 'days'} this Week rather than ${String(usualDays)}, where every Shift Need can still be covered.`
    : null;
}

type WeekOfDraft = { weekStart: string; departmentClose: DepartmentClose };

const isClosedOnOneOf = (dates: string[], departmentClose: DepartmentClose) =>
  dates.some((date) => closedDayOn(date, departmentClose));

function runBeforeText({ inARowBefore }: WorkDays, { weekStart, departmentClose }: WeekOfDraft) {
  const daysLeft = Math.max(0, MOST_DAYS_A_WEEK - inARowBefore);
  const byDayOff = weekDays(weekStart).slice(0, daysLeft + 1);
  if (inARowBefore < FEWEST_DAYS_IN_A_ROW_TO_MENTION || isClosedOnOneOf(byDayOff, departmentClose)) {
    return null;
  }
  const dayOff = formatLocalDate(addDays(weekStart, daysLeft));
  return `Has worked the last ${String(inARowBefore)} days in a row up to this Week: give them a day off on or before ${dayOff}.`;
}

function runAfterText({ inARowAfter }: WorkDays, { weekStart, departmentClose }: WeekOfDraft) {
  const daysLeft = Math.max(0, MOST_DAYS_A_WEEK - inARowAfter);
  const fromDayOff = weekDays(weekStart).slice(-(daysLeft + 1));
  if (inARowAfter < FEWEST_DAYS_IN_A_ROW_TO_MENTION || isClosedOnOneOf(fromDayOff, departmentClose)) {
    return null;
  }
  const dayOff = formatLocalDate(addDays(weekStart, 6 - daysLeft));
  return `Already works the first ${String(inARowAfter)} days of next Week: give them a day off on or after ${dayOff}.`;
}

type DayNotesOfArguments = WeekOfDraft & { workDays: WorkDays; timeBalance: DraftTimeBalance | null };

function dayNotesOf({ workDays, timeBalance, ...week }: DayNotesOfArguments) {
  return [
    sixthDayBarredText(workDays),
    sixthDayOwedText({ sixthDaysOwed: workDays.sixthDaysOwed, timeBalance }),
    runBeforeText(workDays, week),
    runAfterText(workDays, week),
  ].filter((line) => line !== null);
}

type FairnessNotesOfArguments = WeekOfDraft & {
  timeBalance: DraftTimeBalance | null;
  workDays: WorkDays | null;
  shares: FairShare[];
  note: string | null;
};

export function fairnessNotesOf({ timeBalance, workDays, shares, note, ...week }: FairnessNotesOfArguments): string[] {
  const time = timeBalance && timeText(timeBalance);
  const across = timeBalance?.isAcrossDepartments ? ' Hours and days are across all their Departments.' : '';
  const context = { isOwedTimeOff: (timeBalance?.change?.minutes ?? 0) < 0, hasNote: note !== null };
  return [
    ...(time ? [`${time}${across}`] : []),
    ...(workDays ? dayNotesOf({ workDays, timeBalance, ...week }) : []),
    ...shares.map((share) => shareText({ share, ...context })),
  ];
}
