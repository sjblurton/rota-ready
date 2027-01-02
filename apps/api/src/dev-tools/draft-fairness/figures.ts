import { addDays, daysBetween, minutesWorked, weekDays } from '@rota-ready/shared';

const WEEKS_BEFORE = 4;
const DAYS_IN_WEEK = 7;
const SATURDAY = 5;
const SUNDAY = 6;
const MOST_USUAL_DAYS = 5;
const HALF_DAY_HOURS = 4;
const MINUTES_PER_HOUR = 60;

interface FairnessShift {
  person: string;
  date: string;
  startsAt: Date;
  endsAt: Date;
  isLate: boolean;
}

interface FairnessPerson {
  name: string;
  targetHours: number | null;
}

const timeGivenBack = {
  nothing_owed: 'nothing owed',
  full_day_off: 'full day off',
  half_day: 'half day',
  shorter_shifts: 'shorter Shifts',
  not_given_back: 'not given back',
} as const;

type TimeGivenBack = (typeof timeGivenBack)[keyof typeof timeGivenBack];

export interface PersonFigures {
  name: string;
  targetHours: number | null;
  hours: number;
  overTarget: number | null;
  lastWeekOverTarget: number | null;
  averageOverTargetBefore: number | null;
  givenBack: TimeGivenBack | null;
  worksSaturday: boolean;
  worksSunday: boolean;
  saturdaysBefore: number;
  sundaysBefore: number;
  lateShifts: number;
  lateShiftsBefore: number;
  longestRun: number;
}

const hoursOf = (shifts: FairnessShift[]) => minutesWorked(shifts) / MINUTES_PER_HOUR;

const daysWorked = (shifts: FairnessShift[]) => new Set(shifts.map(({ date }) => date)).size;

function medianOf(values: number[]) {
  const sorted = values.toSorted((a, b) => a - b);
  return sorted[Math.floor(sorted.length / 2)] ?? 0;
}

type ShiftsInWeekArguments = { shifts: FairnessShift[]; weekStart: string };

function shiftsInWeek({ shifts, weekStart }: ShiftsInWeekArguments) {
  const days = new Set(weekDays(weekStart));
  return shifts.filter(({ date }) => days.has(date));
}

function longestRunTouching({ shifts, weekStart }: ShiftsInWeekArguments) {
  const dates = [...new Set(shifts.map(({ date }) => date))].toSorted();
  const runs: string[][] = [];
  for (const date of dates) {
    const run = runs.at(-1);
    const previous = run?.at(-1);
    if (run && previous && daysBetween({ from: previous, to: date }) === 1) {
      run.push(date);
      continue;
    }
    runs.push([date]);
  }
  const week = new Set(weekDays(weekStart));
  return Math.max(0, ...runs.filter((run) => run.some((date) => week.has(date))).map((run) => run.length));
}

type GivenBackOfArguments = {
  draft: FairnessShift[];
  weeksBefore: FairnessShift[][];
  targetHours: number;
  lastWeekOverTarget: number;
};

function givenBackOf({ draft, weeksBefore, targetHours, lastWeekOverTarget }: GivenBackOfArguments): TimeGivenBack {
  if (lastWeekOverTarget < HALF_DAY_HOURS) {
    return timeGivenBack.nothing_owed;
  }
  if (hoursOf(draft) >= targetHours) {
    return timeGivenBack.not_given_back;
  }
  const worked = weeksBefore.filter((week) => week.length > 0);
  const usualDays = Math.min(MOST_USUAL_DAYS, medianOf(worked.map(daysWorked)));
  if (daysWorked(draft) < usualDays) {
    return timeGivenBack.full_day_off;
  }
  const usualShiftMinutes = medianOf(worked.flat().map((shift) => minutesWorked([shift])));
  if (draft.some((shift) => minutesWorked([shift]) <= usualShiftMinutes / 2)) {
    return timeGivenBack.half_day;
  }
  return timeGivenBack.shorter_shifts;
}

type FiguresOfPersonArguments = { person: FairnessPerson; shifts: FairnessShift[]; weekStart: string };

function figuresOfPerson({ person: { name, targetHours }, shifts, weekStart }: FiguresOfPersonArguments) {
  const own = shifts.filter((shift) => shift.person === name);
  const draft = shiftsInWeek({ shifts: own, weekStart });
  const weeksBefore = Array.from({ length: WEEKS_BEFORE }, (_, index) =>
    shiftsInWeek({ shifts: own, weekStart: addDays(weekStart, -DAYS_IN_WEEK * (WEEKS_BEFORE - index)) }),
  );
  const before = weeksBefore.flat();
  const lastWeek = weeksBefore.at(-1) ?? [];
  const over = (week: FairnessShift[]) => (targetHours === null ? null : hoursOf(week) - targetHours);
  const lastWeekOverTarget = over(lastWeek);
  const isWorking = (week: string, day: number) => own.some(({ date }) => date === addDays(week, day));
  const weekStartsBefore = Array.from({ length: WEEKS_BEFORE }, (_, index) =>
    addDays(weekStart, -DAYS_IN_WEEK * (index + 1)),
  );
  return {
    name,
    targetHours,
    hours: hoursOf(draft),
    overTarget: over(draft),
    lastWeekOverTarget,
    averageOverTargetBefore: targetHours === null ? null : hoursOf(before) / WEEKS_BEFORE - targetHours,
    givenBack:
      targetHours === null || lastWeekOverTarget === null
        ? null
        : givenBackOf({ draft, weeksBefore, targetHours, lastWeekOverTarget }),
    worksSaturday: isWorking(weekStart, SATURDAY),
    worksSunday: isWorking(weekStart, SUNDAY),
    saturdaysBefore: weekStartsBefore.filter((week) => isWorking(week, SATURDAY)).length,
    sundaysBefore: weekStartsBefore.filter((week) => isWorking(week, SUNDAY)).length,
    lateShifts: draft.filter(({ isLate }) => isLate).length,
    lateShiftsBefore: before.filter(({ isLate }) => isLate).length,
    longestRun: longestRunTouching({ shifts: own, weekStart }),
  };
}

type FairnessFiguresOfArguments = { people: FairnessPerson[]; shifts: FairnessShift[]; weekStart: string };

export function fairnessFiguresOf({ people, shifts, weekStart }: FairnessFiguresOfArguments): PersonFigures[] {
  return people.map((person) => figuresOfPerson({ person, shifts, weekStart }));
}

export type BigDay = {
  date: string;
  title: string;
};

export interface BigDayFigures {
  day: BigDay;
  lastTime: BigDay | null;
  people: { name: string; works: boolean; workedLast: boolean }[];
}

type BigDaysOfArguments = {
  people: FairnessPerson[];
  shifts: FairnessShift[];
  weekStart: string;
  bigDays: BigDay[];
};

type IsOnArguments = { name: string; date: string | undefined };

const yearBefore = (date: string) => String(Number(date.slice(0, 4)) - 1);

export function bigDaysOf({ people, shifts, weekStart, bigDays }: BigDaysOfArguments): BigDayFigures[] {
  const inOrder = bigDays.toSorted((a, b) => a.date.localeCompare(b.date));
  const week = new Set(weekDays(weekStart));
  const lastTimeOf = ({ date, title }: BigDay) =>
    inOrder.find((each) => each.title === title && each.date.startsWith(yearBefore(date))) ?? null;
  const isOn = ({ name, date }: IsOnArguments) => shifts.some((shift) => shift.person === name && shift.date === date);
  return inOrder
    .filter(({ date }) => week.has(date))
    .map((day) => {
      const lastTime = lastTimeOf(day);
      return {
        day,
        lastTime,
        people: people.map(({ name }) => ({
          name,
          works: isOn({ name, date: day.date }),
          workedLast: isOn({ name, date: lastTime?.date }),
        })),
      };
    });
}
