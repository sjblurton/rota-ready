const HOUR_MS = 60 * 60 * 1000;
const ALERTS_PER_HOUR = 5;

export type AlertPermission = { isAllowed: false } | { isAllowed: true; isLastOfTheHour: boolean };

export function createHourlyAlertLimit() {
  let sentAt: number[] = [];
  return function askToAlert(now: Date): AlertPermission {
    sentAt = sentAt.filter((time) => time > now.getTime() - HOUR_MS);
    if (sentAt.length >= ALERTS_PER_HOUR) {
      return { isAllowed: false };
    }
    sentAt.push(now.getTime());
    return { isAllowed: true, isLastOfTheHour: sentAt.length === ALERTS_PER_HOUR };
  };
}
