import { WEEKDAYS, byOpeningTime, openingPeriodMinutes, type OpeningHours, type Weekday } from '@rota-ready/shared';

const MINUTES_PER_HOUR = 60;
const MINUTES_PER_DAY = 24 * MINUTES_PER_HOUR;
const EMPTY_WEEK_STARTS = 6 * MINUTES_PER_HOUR;
const EMPTY_WEEK_ENDS = MINUTES_PER_DAY;
const SHORTEST_SCALE = 6 * MINUTES_PER_HOUR;

export interface GlanceSegment {
  kind: 'open' | 'closeDown';
  leftPercent: number;
  widthPercent: number;
}

interface GlancePeriod {
  opensAt: string;
  closesAt: string;
  closesNextDay: boolean;
  lengthMinutes: number;
}

export interface GlanceDay {
  weekday: Weekday;
  periods: GlancePeriod[];
  segments: GlanceSegment[];
}

export interface GlanceTick {
  time: string;
  leftPercent: number;
  isMidnight: boolean;
}

export interface WeekGlance {
  days: GlanceDay[];
  ticks: GlanceTick[];
}

interface Span {
  starts: number;
  ends: number;
}

function floorHour(minutes: number) {
  return Math.floor(minutes / MINUTES_PER_HOUR) * MINUTES_PER_HOUR;
}

function ceilHour(minutes: number) {
  return Math.ceil(minutes / MINUTES_PER_HOUR) * MINUTES_PER_HOUR;
}

function tickStep(length: number) {
  if (length <= 12 * MINUTES_PER_HOUR) {
    return 3 * MINUTES_PER_HOUR;
  }
  if (length <= 30 * MINUTES_PER_HOUR) {
    return 6 * MINUTES_PER_HOUR;
  }
  return 12 * MINUTES_PER_HOUR;
}

function clockTime(minutes: number) {
  const hours = Math.floor((minutes % MINUTES_PER_DAY) / MINUTES_PER_HOUR);
  return `${String(hours).padStart(2, '0')}:00`;
}

function scaleOf(spans: Span[]): Span {
  if (spans.length === 0) {
    return { starts: EMPTY_WEEK_STARTS, ends: EMPTY_WEEK_ENDS };
  }
  const starts = floorHour(Math.min(...spans.map((span) => span.starts)));
  const ends = ceilHour(Math.max(...spans.map((span) => span.ends)));
  return { starts, ends: Math.max(ends, starts + SHORTEST_SCALE) };
}

type SegmentSpan = { starts: number; ends: number };

export function weekGlance(openingHours: OpeningHours, closeDownMinutes: number): WeekGlance {
  const days = WEEKDAYS.map((weekday) => {
    const periods = openingHours.days.find((day) => day.weekday === weekday)?.periods ?? [];
    const inOrder = [...periods].toSorted(byOpeningTime).map((period) => ({ period, ...openingPeriodMinutes(period) }));
    const spans = inOrder.map(({ opens, closes }, index) => {
      const nextOpens = inOrder[index + 1]?.opens ?? Infinity;
      return { opens, closes, closeDownEnds: Math.min(closes + closeDownMinutes, nextOpens) };
    });
    return { weekday, inOrder, spans };
  });
  const scale = scaleOf(
    days.flatMap(({ spans }) => spans.map(({ opens, closeDownEnds }) => ({ starts: opens, ends: closeDownEnds }))),
  );
  const length = scale.ends - scale.starts;
  const percentOf = (minutes: number) => ((minutes - scale.starts) / length) * 100;
  const segment = (kind: GlanceSegment['kind'], { starts, ends }: SegmentSpan): GlanceSegment[] =>
    ends > starts ? [{ kind, leftPercent: percentOf(starts), widthPercent: percentOf(ends) - percentOf(starts) }] : [];
  const step = tickStep(length);
  const ticks: GlanceTick[] = [];
  for (let minutes = Math.ceil(scale.starts / step) * step; minutes <= scale.ends; minutes += step) {
    ticks.push({ time: clockTime(minutes), leftPercent: percentOf(minutes), isMidnight: minutes === MINUTES_PER_DAY });
  }

  return {
    ticks,
    days: days.map(({ weekday, inOrder, spans }) => ({
      weekday,
      periods: inOrder.map(({ period, opens, closes }) => ({
        opensAt: period.opensAt,
        closesAt: period.closesAt,
        closesNextDay: closes > MINUTES_PER_DAY,
        lengthMinutes: closes - opens,
      })),
      segments: spans.flatMap(({ opens, closes, closeDownEnds }) => [
        ...segment('open', { starts: opens, ends: closes }),
        ...segment('closeDown', { starts: closes, ends: closeDownEnds }),
      ]),
    })),
  };
}
