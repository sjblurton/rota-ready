const MINUTES_PER_HOUR = 60;

export function hoursFromMinutes(minutes: number | null) {
  return minutes === null ? null : minutes / MINUTES_PER_HOUR;
}

export function minutesFromHours(hours: number | null) {
  return hours === null ? null : Math.round(hours * MINUTES_PER_HOUR);
}
