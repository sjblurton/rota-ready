import { SHARE_HISTORY_WEEKS, shareKind, timeChangeKind, type FairShare, type TimeBalance } from '@rota-ready/shared';
import { duration } from './draft-duration.js';

const ROUNDED_TO_MINUTES = 30;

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

type FairnessNotesOfArguments = { timeBalance: DraftTimeBalance | null; shares: FairShare[]; note: string | null };

export function fairnessNotesOf({ timeBalance, shares, note }: FairnessNotesOfArguments): string[] {
  const time = timeBalance && timeText(timeBalance);
  const across = timeBalance?.isAcrossDepartments ? ' Hours and days are across all their Departments.' : '';
  const context = { isOwedTimeOff: (timeBalance?.change?.minutes ?? 0) < 0, hasNote: note !== null };
  return [...(time ? [`${time}${across}`] : []), ...shares.map((share) => shareText({ share, ...context }))];
}
