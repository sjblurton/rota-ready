import { formatLocalDate, type ShiftNeedShortfall } from '@rota-ready/shared';
import { useTranslation } from 'react-i18next';

interface ShiftNeedShortfallsProps {
  shortfalls: ShiftNeedShortfall[] | null | undefined;
}

export function ShiftNeedShortfalls({ shortfalls }: ShiftNeedShortfallsProps) {
  const { t } = useTranslation();
  if (!shortfalls?.length) {
    return null;
  }
  return (
    <ul className="flex flex-col gap-2 text-sm wrap-break-word" aria-label={t('rota.draft.stillShort')}>
      {shortfalls.map(({ shiftNeedId, date, role, startTime, endTime, short }) => (
        <li key={`${shiftNeedId} ${date}`}>
          {t('rota.draft.shortfall', {
            role,
            day: formatLocalDate(date),
            start: startTime,
            end: endTime ?? t('rota.draft.skipClose'),
            count: short,
          })}
        </li>
      ))}
    </ul>
  );
}
