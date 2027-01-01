import { timeChangeKind, type TimeBalance } from '@rota-ready/shared';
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

export function fairnessNotesOf(balance: DraftTimeBalance | null): string[] {
  const time = balance && timeText(balance);
  if (!time) {
    return [];
  }
  return [balance.isAcrossDepartments ? `${time} Hours and days are across all their Departments.` : time];
}
