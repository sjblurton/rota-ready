import { z } from 'zod';
import { validationMessage } from '../system/validation.js';

export const QUARTER_HOUR_MINUTES = 15;

export const WALL_CLOCK_TIME = /^([01]\d|2[0-3]):(?<minutes>[0-5]\d)$/;

export function isOnQuarterHour(minutes: number) {
  return minutes % QUARTER_HOUR_MINUTES === 0;
}

export const wallClockTimeSchema = z
  .string()
  .min(1, { error: validationMessage.required, abort: true })
  .regex(WALL_CLOCK_TIME, { error: validationMessage.invalid, abort: true })
  .refine(
    (time) => isOnQuarterHour(Number(WALL_CLOCK_TIME.exec(time)?.groups?.minutes)),
    validationMessage.shiftQuarterHour,
  );
