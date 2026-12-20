import { TriangleAlert } from 'lucide-react';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Button } from '@/shadcn/components/ui/button';
import { type RotaRef } from '@/features/rota/queries/rota-queries/rota-queries';
import { useWarningLines } from '@/features/rota/components/rota-page/use-warning-lines/use-warning-lines';
import { WarningLines } from '../warning-lines/warning-lines';

const LINES_SHOWN_WHEN_COLLAPSED = 3;

export function ComputerWarningsSummary({ rotaRef }: { rotaRef: RotaRef }) {
  const { t } = useTranslation();
  const [showAll, setShowAll] = useState(false);
  const warnings = useWarningLines(rotaRef);
  const count = warnings.all.length;
  const hasWarnings = count > 0;
  const isCollapsible = count > LINES_SHOWN_WHEN_COLLAPSED;
  return (
    <div
      className={
        hasWarnings
          ? 'flex flex-col gap-2 rounded-sm border border-warning-border bg-warning px-3 py-2 text-sm text-warning-foreground'
          : undefined
      }
    >
      <div role="status">
        {hasWarnings && (
          <p className="flex items-start gap-2">
            <TriangleAlert aria-hidden="true" className="mt-0.5 size-4 shrink-0" />
            <span>{t('rota.warnings.summary', { count })}</span>
          </p>
        )}
      </div>
      {hasWarnings && (
        <>
          <WarningLines warnings={warnings} limit={showAll ? count : LINES_SHOWN_WHEN_COLLAPSED} />
          {isCollapsible && (
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="self-start"
              aria-expanded={showAll}
              onClick={() => setShowAll((wasShowingAll) => !wasShowingAll)}
            >
              {showAll ? t('rota.warnings.showFewer') : t('rota.warnings.showAll', { count })}
            </Button>
          )}
        </>
      )}
    </div>
  );
}
