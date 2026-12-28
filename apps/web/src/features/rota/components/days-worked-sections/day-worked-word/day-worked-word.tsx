import type { DayWorkedState } from '@rota-ready/shared';
import { useTranslation } from 'react-i18next';

const wordClassName: Record<DayWorkedState, string> = {
  worked: 'font-bold text-success-foreground',
  working: 'font-bold text-success-foreground',
  off: '',
  no_record: 'text-muted-foreground italic',
};

export function DayWorkedWord({ state }: { state: DayWorkedState }) {
  const { t } = useTranslation();
  return <span className={wordClassName[state]}>{t(`rota.staffPanel.state.${state}`)}</span>;
}
