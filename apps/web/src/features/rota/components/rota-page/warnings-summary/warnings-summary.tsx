import { DAILY_REST_HOURS, WEEKLY_REST_HOURS } from '@rota-ready/shared';
import { TriangleAlert } from 'lucide-react';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Button } from '@/shadcn/components/ui/button';
import { WarningList } from './warning-list/warning-list';
import { type RotaRef } from '@/features/rota/queries/rota-queries/rota-queries';
import { useWarningLines } from '@/features/rota/components/rota-page/use-warning-lines/use-warning-lines';

const LINES_SHOWN_WHEN_COLLAPSED = 3;

export function WarningsSummary({ rotaRef }: { rotaRef: RotaRef }) {
  const { t } = useTranslation();
  const [showAll, setShowAll] = useState(false);
  const { rest, other, all } = useWarningLines(rotaRef);
  const hasWarnings = all.length > 0;
  const collapsible = all.length > LINES_SHOWN_WHEN_COLLAPSED;
  const shown = new Set(
    (showAll || !collapsible ? all : all.slice(0, LINES_SHOWN_WHEN_COLLAPSED)).map(({ key }) => key),
  );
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
            <span>{t('rota.warnings.summary', { count: all.length })}</span>
          </p>
        )}
      </div>
      {hasWarnings && (
        <>
          {rest.length > 0 && (
            <p className="pl-6 font-medium">
              {t('rota.restWarning.summary', {
                count: rest.length,
                dailyRestHours: DAILY_REST_HOURS,
                weeklyRestHours: WEEKLY_REST_HOURS,
              })}
            </p>
          )}
          <WarningList label={t('rota.restWarning.listLabel')} lines={rest.filter(({ key }) => shown.has(key))} />
          {rest.length > 0 && other.length > 0 && (
            <p className="pl-6 font-medium">{t('rota.warnings.otherHeading', { count: other.length })}</p>
          )}
          <WarningList label={t('rota.warnings.otherListLabel')} lines={other.filter(({ key }) => shown.has(key))} />
          {collapsible && (
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="self-start"
              aria-expanded={showAll}
              onClick={() => setShowAll(!showAll)}
            >
              {showAll ? t('rota.warnings.showFewer') : t('rota.warnings.showAll', { count: all.length })}
            </Button>
          )}
        </>
      )}
    </div>
  );
}
