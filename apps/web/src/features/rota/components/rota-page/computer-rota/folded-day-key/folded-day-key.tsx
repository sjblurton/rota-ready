import { useIsManagerOf } from '@/features/venues/hooks/use-is-manager-of/use-is-manager-of';
import { useTranslation } from 'react-i18next';
import { DayKeyList } from '@/features/rota/components/day-key-list/day-key-list';
import { AccordionLine } from '@/features/rota/components/accordion-line/accordion-line';
import { ShiftLabelKey } from './shift-label-key/shift-label-key';

export function FoldedDayKey({ venueId }: { venueId: string }) {
  const { t } = useTranslation();
  const isManager = useIsManagerOf(venueId);
  return (
    <AccordionLine tone="plainBox" label={t('rota.dayKey.label')}>
      <div className="flex flex-col gap-3">
        <DayKeyList isForManager={isManager} />
        <ShiftLabelKey />
      </div>
    </AccordionLine>
  );
}
