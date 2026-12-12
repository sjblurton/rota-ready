import { formatLocalDate, type UnavailableClash } from '@rota-ready/shared';
import { useTranslation } from 'react-i18next';
import { usePartDayTimes } from '@/features/rota/components/rota-page/rota-grid/unavailable-on-rota/unavailable-on-rota';

export function useUnavailableClashText() {
  const { t, i18n } = useTranslation();
  const partDayTimes = usePartDayTimes();
  const list = (items: string[]) => new Intl.ListFormat(i18n.language).format(items);

  return (clashes: UnavailableClash[]) => {
    const allDays = clashes.filter(({ allDay }) => allDay).map(({ date }) => formatLocalDate(date));
    const onAllDays = allDays.length > 0 ? [t('rota.unavailableWarning.onDays', { days: list(allDays) })] : [];
    const partDays = clashes
      .filter(({ allDay }) => !allDay)
      .map(({ date, times }) =>
        t('rota.unavailableWarning.partOfDay', { times: partDayTimes(times), day: formatLocalDate(date) }),
      );
    return list([...onAllDays, ...partDays]);
  };
}
