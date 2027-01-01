import { useTranslation } from 'react-i18next';
import { DayKeyList } from '@/features/rota/components/day-key-list/day-key-list';
import { AccordionLine } from '@/features/rota/components/rota-page/accordion-line/accordion-line';

export function FoldedDayKey() {
  const { t } = useTranslation();
  return (
    <AccordionLine tone="plainBox" label={t('rota.dayKey.label')}>
      <DayKeyList />
    </AccordionLine>
  );
}
