import { formatLocalDate, type ReceivedShiftNeedShortfall } from '@rota-ready/shared';
import { useTranslation } from 'react-i18next';
import { useSkipReasonText } from '../use-skip-reason-text/use-skip-reason-text';

interface ShiftNeedShortfallsProps {
  shortfalls: ReceivedShiftNeedShortfall[] | null | undefined;
}

export function ShiftNeedShortfalls({ shortfalls }: ShiftNeedShortfallsProps) {
  const { t } = useTranslation();
  const reasonText = useSkipReasonText();
  if (!shortfalls?.length) {
    return null;
  }
  return (
    <ul className="flex flex-col gap-2 text-sm wrap-break-word" aria-label={t('rota.draft.stillShort')}>
      {shortfalls.map(({ shiftNeedId, date, role, startTime, endTime, short, people }) => (
        <li key={`${shiftNeedId} ${date}`}>
          <details>
            <summary className="cursor-pointer">
              {t('rota.draft.shortfall', {
                role,
                day: formatLocalDate(date),
                start: startTime,
                end: endTime ?? t('rota.draft.skipClose'),
                count: short,
              })}
            </summary>
            {people.length === 0 ? (
              <p className="mt-1 pl-4 text-muted-foreground">{t('rota.draft.nobodyHasRole')}</p>
            ) : (
              <ul className="mt-1 flex flex-col gap-1 pl-4 text-muted-foreground">
                {people.map(({ staffMemberId, name, reasons }) => (
                  <li key={staffMemberId}>
                    {name}
                    {': '}
                    {reasons.length === 0 ? t('rota.draft.couldTakeIt') : reasonText(reasons)}
                  </li>
                ))}
              </ul>
            )}
          </details>
        </li>
      ))}
    </ul>
  );
}
