import { TriangleAlert } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { AccordionLine } from '@/components/accordion-line/accordion-line';
import type { RotaRef } from '@/features/rota/queries/rota-queries/rota-queries';
import { useWarningLines } from '@/features/rota/components/rota-page/use-warning-lines/use-warning-lines';
import { WarningLines } from '../warning-lines/warning-lines';

export function PhoneWarningsSummary({ rotaRef }: { rotaRef: RotaRef }) {
  const { t } = useTranslation();
  const warnings = useWarningLines(rotaRef);
  const count = warnings.all.length;
  return (
    <div role="status">
      {count > 0 && (
        <AccordionLine
          tone="warning"
          icon={<TriangleAlert aria-hidden="true" className="size-4 shrink-0" />}
          label={t('rota.warnings.count', { count })}
        >
          <div className="flex flex-col gap-2 [&_p:not(:last-child)]:mb-0">
            <p className="pl-6">{t('rota.warnings.canStillPublish')}</p>
            <WarningLines warnings={warnings} />
          </div>
        </AccordionLine>
      )}
    </div>
  );
}
