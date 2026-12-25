import { formatLocalDate, type RotaSpecialDay } from '@rota-ready/shared';
import { useTranslation } from 'react-i18next';
import { PanelHeader } from '@/features/rota/components/panel-header/panel-header';
import type { RotaDay } from '@/features/rota/components/rota-days/rota-days';
import { DayAbout } from './day-about/day-about';

interface DaySheetHeaderProps {
  date: string;
  day: RotaDay | undefined;
  specialDay?: RotaSpecialDay | undefined;
  workingCount: number;
}

export function DaySheetHeader({ date, day, specialDay, workingCount }: DaySheetHeaderProps) {
  const { t } = useTranslation();
  return (
    <PanelHeader title={formatLocalDate(date)}>
      <DayAbout day={day} specialDay={specialDay} />
      <span className="block">{t('rota.daySheet.working', { count: workingCount })}</span>
    </PanelHeader>
  );
}
