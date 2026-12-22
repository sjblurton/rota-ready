import type { DayWorkedState } from '@rota-ready/shared';
import { useTranslation } from 'react-i18next';

const wordClassName: Record<DayWorkedState, string> = {
  worked: 'rounded-sm border border-success-border bg-success px-1.5 font-semibold text-success-foreground',
  working: 'rounded-sm border border-success-border bg-success px-1.5 font-semibold text-success-foreground',
  off: 'px-1.5',
  no_record: 'px-1.5 text-muted-foreground italic',
};

export function DayWorkedWord({ state }: { state: DayWorkedState }) {
  const { t } = useTranslation();
  return <span className={wordClassName[state]}>{t(`rota.staffPanel.state.${state}`)}</span>;
}
