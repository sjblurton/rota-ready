import { useTranslation } from 'react-i18next';
import { DayKeyList } from '@/features/rota/components/day-key-list/day-key-list';
import { AccordionLine } from '@/features/rota/components/accordion-line/accordion-line';
import { ShiftLabelKey } from './shift-label-key/shift-label-key';

export function FoldedDayKey() {
  const { t } = useTranslation();
  return (
    <AccordionLine tone="plainBox" label={t('rota.dayKey.label')}>
      <div className="flex flex-col gap-3">
        <DayKeyList />
        <ShiftLabelKey />
      </div>
    </AccordionLine>
  );
}
