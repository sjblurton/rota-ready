const MINUTE_MS = 60_000;

interface WorkedTime {
  startsAt: Date;
  endsAt: Date;
}

export function minutesWorked(shifts: WorkedTime[]) {
  return shifts.reduce((total, { startsAt, endsAt }) => total + Math.round((endsAt.getTime() - startsAt.getTime()) / MINUTE_MS), 0);
}
