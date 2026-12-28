import { addDays, formatDayOfMonth, type ComparedWeek } from '@rota-ready/shared';
import { useTranslation } from 'react-i18next';

const SATURDAY = 5;

export function WeekHeads({ weeks }: { weeks: ComparedWeek[] }) {
  const { t } = useTranslation();
  return (
    <div
      aria-hidden="true"
      className="sticky -top-4 z-10 flex items-end justify-between gap-2 py-1 text-xs text-muted-foreground bg-popover"
    >
      <span>{t('rota.compare.columns')}</span>
      <span className="flex gap-3">
        {weeks.map(({ weekStart, isDraft }) => (
          <span key={weekStart} className="flex w-6 flex-col items-center tabular-nums">
            {formatDayOfMonth(addDays(weekStart, SATURDAY))}
            <span className="h-4 whitespace-nowrap">{isDraft && t('rota.status.draft')}</span>
          </span>
        ))}
      </span>
    </div>
  );
}
