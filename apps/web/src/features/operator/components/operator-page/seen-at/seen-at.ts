import { formatDate, formatTime } from '@rota-ready/shared';

export function seenAt(instant: string) {
  const moment = new Date(instant);
  const options = { timeZone: new Intl.DateTimeFormat().resolvedOptions().timeZone };
  return `${formatDate(moment, options)}, ${formatTime(moment, options)}`;
}
