import { useTranslation } from 'react-i18next';
import type { RotaRef } from '@/features/rota/queries/rota-queries/rota-queries';
import { useDayPeople } from '../../use-day-people/use-day-people';

type WorkingCountProps = { rotaRef: RotaRef; today: string; date: string };

export function WorkingCount({ rotaRef, today, date }: WorkingCountProps) {
  const { t } = useTranslation();
  const { working } = useDayPeople({ rotaRef, today, date });
  return <span className="block">{t('rota.daySheet.working', { count: working.length })}</span>;
}
