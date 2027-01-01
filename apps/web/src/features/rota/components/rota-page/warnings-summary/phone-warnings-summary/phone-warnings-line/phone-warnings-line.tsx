import { TriangleAlert } from 'lucide-react';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { AccordionLine } from '@/features/rota/components/rota-page/accordion-line/accordion-line';
import type { useWarningLines } from '@/features/rota/components/rota-page/use-warning-lines/use-warning-lines';
import { WarningList } from '../../warning-list/warning-list';

export function PhoneWarningsLine({ warnings }: { warnings: ReturnType<typeof useWarningLines> }) {
  const { t } = useTranslation();
  const count = warnings.all.length;
  const [isOpen, setIsOpen] = useState(false);
  return (
    <AccordionLine
      tone="warning"
      icon={<TriangleAlert aria-hidden="true" className="size-4.5 shrink-0" />}
      label={isOpen ? t('rota.warnings.tapToHide', { count }) : t('rota.warnings.tapToSee', { count })}
      isOpen={isOpen}
      onOpenChange={setIsOpen}
    >
      <div className="flex flex-col text-base">
        <WarningList label={t('rota.restWarning.listLabel')} lines={warnings.rest} look="rows" />
        <WarningList label={t('rota.warnings.otherListLabel')} lines={warnings.other} look="rows" />
        <p className="-mx-4 border-t border-current/25 px-4 pt-2.5">{t('rota.warnings.canStillPublish')}</p>
      </div>
    </AccordionLine>
  );
}
