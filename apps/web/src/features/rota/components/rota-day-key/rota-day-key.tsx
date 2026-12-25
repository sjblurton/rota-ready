import { useTranslation } from 'react-i18next';
import { AccordionLine } from '@/components/accordion-line/accordion-line';
import { usePhoneLayout } from '@/lib/phone-layout/phone-layout';
import { DayKeyList } from '@/features/rota/components/day-key-list/day-key-list';
import { ShiftMarkKey } from '@/features/rota/components/shift-mark-key/shift-mark-key';

export function RotaDayKey({ shouldShowUnavailable }: { shouldShowUnavailable: boolean }) {
  const { t } = useTranslation();
  const isPhone = usePhoneLayout();
  if (!isPhone) {
    return <DayKeyList shouldShowUnavailable={shouldShowUnavailable} />;
  }
  return (
    <AccordionLine tone="plain" label={t('rota.dayKey.label')}>
      <div className="flex flex-col gap-4">
        <DayKeyList shouldShowUnavailable={shouldShowUnavailable} />
        <ShiftMarkKey shownTo="viewer" />
      </div>
    </AccordionLine>
  );
}
