import { useTranslation } from 'react-i18next';
import { usePhoneLayout } from '@/features/rota/hooks/phone-layout/phone-layout';
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from '@/shadcn/components/ui/accordion';
import { DayKeyList } from './day-key-list/day-key-list';

export function RotaDayKey() {
  const { t } = useTranslation();
  const isPhone = usePhoneLayout();
  if (!isPhone) {
    return <DayKeyList />;
  }
  return (
    <Accordion type="single" collapsible>
      <AccordionItem value="key" className="rounded-sm border px-3 not-last:border-b">
        <AccordionTrigger className="min-h-11 items-center">{t('rota.dayKey.label')}</AccordionTrigger>
        <AccordionContent className="h-auto">
          <DayKeyList />
        </AccordionContent>
      </AccordionItem>
    </Accordion>
  );
}
