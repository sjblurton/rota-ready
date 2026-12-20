import { unavailableTimeOf, unavailableTimeSchema, type UnavailableTimes } from '@rota-ready/shared';
import { useTranslation } from 'react-i18next';

export function usePartDayTimes() {
  const { t, i18n } = useTranslation();
  return (everyWeek: UnavailableTimes[]) =>
    new Intl.ListFormat(i18n.language).format(
      everyWeek.flatMap((entry) => {
        const time = unavailableTimeOf(entry);
        if (time === unavailableTimeSchema.enum.all_day) {
          return [];
        }
        return [t(`rota.unavailableDay.${time}`, { startsAt: entry.startsAt ?? '', endsAt: entry.endsAt ?? '' })];
      }),
    );
}
