import { unavailableOn } from '../staff/unavailable-clash.js';
import { addDays, weekDays, weekStartOfDate } from '../time/week.js';
import { weekdaysFreeEveryWeek, type StaffMemberTime, type WorkedDay } from './time-balance.js';

const DAYS_IN_WEEK = 7;
const SATURDAY = 5;
const SUNDAY = 6;
const MOST_DAYS_THEY_KEEP = 2;
const FEWEST_WEEKS_TO_HAVE_WORKED_EVERY_ONE = 2;
const NEAR_ENOUGH = 0.25;

export const SHARE_HISTORY_WEEKS = 3;

export const shareKind = {
  saturday: 'saturday',
  sunday: 'sunday',
  late: 'late',
} as const;

type ShareKind = (typeof shareKind)[keyof typeof shareKind];

export interface SharedDay extends WorkedDay {
  isLate: boolean;
}

export interface StaffMemberSharing extends Pick<
  StaffMemberTime,
  'id' | 'targetMinutes' | 'countedWeeks' | 'unavailable'
> {
  roles: string[];
  days: SharedDay[];
}

export interface FairShare {
  kind: ShareKind;
  isOver: boolean;
  worked: number;
  weeks: number;
  fairly: number;
}

interface Kind {
  workedIn: (member: StaffMemberSharing, week: string) => number;
  couldWorkIn: (member: StaffMemberSharing, week: string) => boolean;
  isEveryWeekTooMany: boolean;
  tooManyMore: number;
}

function weekendDay(day: number): Kind {
  const workedIn = ({ days }: StaffMemberSharing, week: string) =>
    days.some(({ date }) => date === addDays(week, day)) ? 1 : 0;
  return {
    workedIn,
    couldWorkIn: (member, week) =>
      workedIn(member, week) > 0 || !unavailableOn(addDays(week, day), member.unavailable)?.allDay,
    isEveryWeekTooMany: true,
    tooManyMore: 1,
  };
}

const lateShiftsIn = ({ days }: StaffMemberSharing, week: string) =>
  days.filter(({ date, isLate }) => isLate && weekStartOfDate(date) === week).length;

function isEveningFree(date: string, { unavailable }: StaffMemberSharing) {
  const taken = unavailableOn(date, unavailable);
  return !taken || (!taken.allDay && taken.everyWeek.every(({ endsAt }) => endsAt !== null));
}

const kinds: Record<ShareKind, Kind> = {
  saturday: weekendDay(SATURDAY),
  sunday: weekendDay(SUNDAY),
  late: {
    workedIn: lateShiftsIn,
    couldWorkIn: (member, week) =>
      lateShiftsIn(member, week) > 0 || weekDays(week).some((date) => isEveningFree(date, member)),
    isEveryWeekTooMany: false,
    tooManyMore: 1.5,
  },
};

function groupsByRole(team: StaffMemberSharing[]) {
  let groups: StaffMemberSharing[][] = [];
  for (const member of team) {
    const joined = groups.filter((group) =>
      group.some((other) => other.roles.some((role) => member.roles.includes(role))),
    );
    groups = [...groups.filter((group) => !joined.includes(group)), [...joined.flat(), member]];
  }
  return groups;
}

function weeklyMinutesOf({ targetMinutes, countedWeeks, days }: StaffMemberSharing, weeks: string[]) {
  if (targetMinutes !== null) {
    return targetMinutes;
  }
  const onRota = weeks.filter((week) => countedWeeks.includes(week));
  const worked = days.filter(({ date }) => onRota.includes(weekStartOfDate(date)));
  return onRota.length > 0 ? worked.reduce((total, { minutes }) => total + minutes, 0) / onRota.length : 0;
}

type TallyArguments = { group: StaffMemberSharing[]; weeks: string[]; kind: Kind };

function tallyOf({ group, weeks, kind }: TallyArguments) {
  const tallies = new Map(group.map(({ id }) => [id, { worked: 0, weeks: 0, fairly: 0 }]));
  const weightOf = new Map(group.map((member) => [member.id, weeklyMinutesOf(member, weeks)]));
  for (const week of weeks) {
    const sharing = group.filter((member) => member.countedWeeks.includes(week) && kind.couldWorkIn(member, week));
    const allWorked = sharing.reduce((total, member) => total + kind.workedIn(member, week), 0);
    const allWeight = sharing.reduce((total, { id }) => total + (weightOf.get(id) ?? 0), 0);
    for (const member of sharing) {
      const tally = tallies.get(member.id);
      if (!tally || allWeight === 0) {
        continue;
      }
      tally.worked += kind.workedIn(member, week);
      tally.weeks += 1;
      tally.fairly += (allWorked * (weightOf.get(member.id) ?? 0)) / allWeight;
    }
  }
  return tallies;
}

function isOverShare(
  { worked, weeks, fairly }: Omit<FairShare, 'kind' | 'isOver'>,
  { isEveryWeekTooMany, tooManyMore }: Kind,
) {
  const excess = worked - fairly;
  const hasWorkedEveryOne =
    isEveryWeekTooMany && weeks >= FEWEST_WEEKS_TO_HAVE_WORKED_EVERY_ONE && worked === weeks && excess > NEAR_ENOUGH;
  return excess >= tooManyMore || hasWorkedEveryOne;
}

type SharesOfGroupArguments = { group: StaffMemberSharing[]; weekStart: string; kindName: ShareKind };

function sharesOfGroup({ group, weekStart, kindName }: SharesOfGroupArguments) {
  const kind = kinds[kindName];
  const weeks = Array.from({ length: SHARE_HISTORY_WEEKS }, (_, index) =>
    addDays(weekStart, -DAYS_IN_WEEK * (index + 1)),
  );
  const tallies = tallyOf({ group, weeks, kind });
  const shares = group
    .filter((member) => kind.couldWorkIn(member, weekStart))
    .flatMap(({ id }) => {
      const tally = tallies.get(id);
      if (!tally || tally.weeks === 0) {
        return [];
      }
      const isOver = isOverShare(tally, kind);
      const isDue = tally.fairly - tally.worked > NEAR_ENOUGH;
      return isOver || isDue ? [{ id, share: { ...tally, kind: kindName, isOver } }] : [];
    });
  const canSwap = shares.some(({ share }) => share.isOver) && shares.some(({ share }) => !share.isOver);
  return canSwap ? shares : [];
}

type FairSharesOfArguments = { team: StaffMemberSharing[]; weekStart: string };

export function fairSharesOf({ team, weekStart }: FairSharesOfArguments): Map<string, FairShare[]> {
  const sharing = team.filter(
    ({ unavailable }) => weekdaysFreeEveryWeek(weekStart, unavailable).length > MOST_DAYS_THEY_KEEP,
  );
  const shares = groupsByRole(sharing).flatMap((group) =>
    Object.values(shareKind).flatMap((kindName) => sharesOfGroup({ group, weekStart, kindName })),
  );
  return new Map(
    [...Map.groupBy(shares, ({ id }) => id)].map(([id, own]) => [id, own.map(({ share }) => share)] as const),
  );
}
