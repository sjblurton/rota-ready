import { unavailableTimeOf, type UnavailableEveryWeek } from '@rota-ready/shared';
import { useTranslation } from 'react-i18next';

export function useUnavailableEveryWeekText() {
  const { t } = useTranslation();

  function summaryOf(entry: UnavailableEveryWeek): string {
    const days = t(`unavailableEveryWeek.daysShort.${entry.days}`);
    const startsAt = entry.startsAt ?? '';
    const endsAt = entry.endsAt ?? '';
    return t(`unavailableEveryWeek.summary.${unavailableTimeOf(entry)}`, { days, startsAt, endsAt });
  }

  return { summaryOf };
}
