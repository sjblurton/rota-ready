import { weekendDayStateSchema } from '@rota-ready/shared';
import { useTranslation } from 'react-i18next';
import { WeekendSquare } from '@/features/rota/components/weekend-square/weekend-square';

export function ComparisonLegend({ hasPlanned }: { hasPlanned: boolean }) {
  const { t } = useTranslation();
  const { planned } = weekendDayStateSchema.enum;
  const states = weekendDayStateSchema.options.filter((state) => hasPlanned || state !== planned);
  return (
    <ul aria-label={t('rota.compare.key')} className="flex flex-wrap gap-x-3 gap-y-1 text-sm">
      {states.map((state) => (
        <li key={state} className="flex items-center gap-1.5">
          <WeekendSquare state={state} />
          {t(`rota.compare.state.${state}`)}
        </li>
      ))}
    </ul>
  );
}
