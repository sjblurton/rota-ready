import { useTranslation } from 'react-i18next';
import { AccordionLine } from '@/features/rota/components/accordion-line/accordion-line';
import { DayKeyList } from '@/features/rota/components/day-key-list/day-key-list';
import { ShiftMarkKey } from '@/features/rota/components/shift-mark-key/shift-mark-key';
import { usePhoneLayout } from '@/lib/phone-layout/phone-layout';

export function RotaHelpKey() {
  const { t } = useTranslation();
  const isPhone = usePhoneLayout();
  if (!isPhone) {
    return null;
  }
  return (
    <AccordionLine tone="plainBox" label={t('rota.dayKey.label')}>
      <div className="flex flex-col gap-3">
        <DayKeyList />
        <ShiftMarkKey />
      </div>
    </AccordionLine>
  );
}
