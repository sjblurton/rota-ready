import { unavailableTimeOf, unavailableTimeSchema, type UnavailableTimes } from '@rota-ready/shared';
import { useTranslation } from 'react-i18next';

const timeKeys = {
  beforeAfter: { before: 'before', after: 'after', between: 'between' },
  untilFrom: { before: 'until', after: 'from', between: 'between' },
} as const;

export function usePartDayTimes(wording: keyof typeof timeKeys = 'beforeAfter') {
  const { t, i18n } = useTranslation();
  return (everyWeek: UnavailableTimes[]) =>
    new Intl.ListFormat(i18n.language).format(
      everyWeek.flatMap((entry) => {
        const time = unavailableTimeOf(entry);
        if (time === unavailableTimeSchema.enum.all_day) {
          return [];
        }
        return [
          t(`rota.unavailableDay.${timeKeys[wording][time]}`, {
            startsAt: entry.startsAt ?? '',
            endsAt: entry.endsAt ?? '',
          }),
        ];
      }),
    );
}
