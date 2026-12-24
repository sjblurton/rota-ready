import type { Shift } from '@rota-ready/shared';

const MILLISECONDS_PER_MINUTE = 60_000;

export function shiftMinutes({ startsAt, endsAt }: Pick<Shift, 'startsAt' | 'endsAt'>) {
  return (Date.parse(endsAt) - Date.parse(startsAt)) / MILLISECONDS_PER_MINUTE;
}
