import { quarterHourTimes } from '@rota-ready/shared';

export const times = quarterHourTimes();
export const timesAfterMidnight = times.slice(1);
