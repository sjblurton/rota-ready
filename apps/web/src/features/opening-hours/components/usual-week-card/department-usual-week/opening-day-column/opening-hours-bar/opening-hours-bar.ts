import { openingPeriodMinutes, type OpeningPeriod } from '@rota-ready/shared';

const SCALE_STARTS = 6 * 60;
const SCALE_ENDS = (24 + 3) * 60;
const SCALE_LENGTH = SCALE_ENDS - SCALE_STARTS;

export interface BarSegment {
  leftPercent: number;
  widthPercent: number;
}

export function openingHoursBarSegments(periods: OpeningPeriod[]): BarSegment[] {
  return periods.flatMap((period) => {
    const { opens, closes } = openingPeriodMinutes(period);
    const start = Math.max(opens, SCALE_STARTS);
    const end = Math.min(closes, SCALE_ENDS);
    if (end <= start) return [];
    return [
      {
        leftPercent: ((start - SCALE_STARTS) / SCALE_LENGTH) * 100,
        widthPercent: ((end - start) / SCALE_LENGTH) * 100,
      },
    ];
  });
}
