import { DAILY_REST_HOURS, WEEKLY_REST_HOURS } from '@rota-ready/shared';
import { TriangleAlert } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Button } from '@/shadcn/components/ui/button';
import { type RotaRef } from '@/features/rota/queries/rota-queries/rota-queries';
import { useRestWarningLines } from './use-rest-warning-lines';

function moveFocusTo(elementId: string) {
  const target = document.getElementById(elementId);
  target?.scrollIntoView({ block: 'center' });
  target?.focus({ preventScroll: true });
}

export function RestWarningsSummary({ rotaRef }: { rotaRef: RotaRef }) {
  const { t } = useTranslation();
  const lines = useRestWarningLines(rotaRef);
  const hasWarnings = lines.length > 0;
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
            <span>
              {t('rota.restWarning.summary', {
                count: lines.length,
                dailyRestHours: DAILY_REST_HOURS,
                weeklyRestHours: WEEKLY_REST_HOURS,
              })}
            </span>
          </p>
        )}
      </div>
      {hasWarnings && (
        <ul aria-label={t('rota.restWarning.listLabel')} className="flex flex-col items-start gap-1 pl-6">
          {lines.map((line) => (
            <li key={line.key}>
              <Button
                type="button"
                variant="link"
                size="sm"
                className="h-auto p-0 text-left font-normal whitespace-normal text-warning-foreground"
                onClick={() => moveFocusTo(line.targetId)}
              >
                {line.text}
              </Button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
