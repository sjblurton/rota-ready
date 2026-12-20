import { TriangleAlert } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import type { RotaRef } from '@/features/rota/queries/rota-queries/rota-queries';
import { useWarningLines } from '@/features/rota/components/rota-page/use-warning-lines/use-warning-lines';
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from '@/shadcn/components/ui/accordion';
import { cn } from '@/shadcn/lib/utils';
import { WarningLines } from '../warning-lines/warning-lines';

export function PhoneWarningsSummary({ rotaRef }: { rotaRef: RotaRef }) {
  const { t } = useTranslation();
  const warnings = useWarningLines(rotaRef);
  const count = warnings.all.length;
  const hasWarnings = count > 0;
  return (
    <Accordion type="single" collapsible>
      <AccordionItem
        value="warnings"
        className={cn(hasWarnings && 'rounded-sm border border-warning-border bg-warning px-3 text-warning-foreground')}
      >
        <div role="status">
          {hasWarnings && (
            <AccordionTrigger className="min-h-11 items-center **:data-[slot=accordion-trigger-icon]:text-warning-foreground">
              <span className="flex items-center gap-2">
                <TriangleAlert aria-hidden="true" className="size-4 shrink-0" />
                {t('rota.warnings.count', { count })}
              </span>
            </AccordionTrigger>
          )}
        </div>
        {hasWarnings && (
          <AccordionContent className="flex h-auto flex-col gap-2 [&_p:not(:last-child)]:mb-0">
            <p className="pl-6">{t('rota.warnings.canStillPublish')}</p>
            <WarningLines warnings={warnings} />
          </AccordionContent>
        )}
      </AccordionItem>
    </Accordion>
  );
}
