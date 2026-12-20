import { useTranslation } from 'react-i18next';
import { formatLocalDate } from '@rota-ready/shared';

interface WeekHeadingProps {
  weekStart: string;
}

export function WeekHeading({ weekStart }: WeekHeadingProps) {
  const { t } = useTranslation();
  return (
    <div role="status">
      <h2 className="text-lg font-semibold">
        {t('rota.weekOf', { date: formatLocalDate(weekStart, { withYear: true }) })}
      </h2>
    </div>
  );
}
