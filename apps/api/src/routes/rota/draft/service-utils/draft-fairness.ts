import { timeChangeKind, type TimeBalance } from '@rota-ready/shared';
import { duration } from './draft-duration.js';

const ROUNDED_TO_MINUTES = 30;

const about = (minutes: number) => `about ${duration(Math.round(minutes / ROUNDED_TO_MINUTES) * ROUNDED_TO_MINUTES)}`;

function daysPhrase({ isAwayThisWeek, usualDays }: TimeBalance) {
  return isAwayThisWeek || usualDays === 0 ? '' : `, ${usualDays - 1} days rather than the usual ${usualDays}`;
}

type ChangeText = (balance: TimeBalance, changeMinutes: number) => string;

const changeTexts: Record<NonNullable<TimeBalance['change']>['kind'], ChangeText> = {
  [timeChangeKind.full_day_off]: (balance, minutes) =>
    `${about(balance.balanceMinutes)} over. Owed a full day off (${duration(minutes)}): aim for ${about(balance.aimMinutes)} this Week${daysPhrase(balance)}.`,
  [timeChangeKind.half_day]: (balance, minutes) =>
    `${about(balance.balanceMinutes)} over. Owed a half day (${duration(minutes)}): aim for ${about(balance.aimMinutes)} this Week, with one Shift ${duration(minutes)} shorter.`,
  [timeChangeKind.extra_shift]: (balance) =>
    `${about(-balance.balanceMinutes)} short. Room for one more Shift: aim for ${about(balance.aimMinutes)} this Week.`,
  [timeChangeKind.longer_shifts]: (balance, minutes) =>
    `${about(-balance.balanceMinutes)} short. Longer Shifts, ${about(minutes)} more in all: aim for ${about(balance.aimMinutes)} this Week.`,
};

function timeText(balance: TimeBalance) {
  const { change, isAwayThisWeek, isTimeOffGivenElsewhere, balanceMinutes, aimMinutes } = balance;
  if (change) {
    return changeTexts[change.kind](balance, Math.abs(change.minutes));
  }
  if (isTimeOffGivenElsewhere) {
    return `${about(balanceMinutes)} over, and Shifts in another Department this Week already leave the time off: aim for ${about(aimMinutes)} in all this Week.`;
  }
  return isAwayThisWeek ? `Unavailable on dates this Week: aim for ${about(aimMinutes)}.` : null;
}

export function fairnessNotesOf(balance: TimeBalance | null): string[] {
  const time = balance && timeText(balance);
  return time ? [time] : [];
}
