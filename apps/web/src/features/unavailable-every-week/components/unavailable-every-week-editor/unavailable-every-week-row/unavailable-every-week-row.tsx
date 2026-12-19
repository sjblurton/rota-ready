import type { UnavailableEveryWeek } from '@rota-ready/shared';
import { useTranslation } from 'react-i18next';
import { Button } from '@/shadcn/components/ui/button';
import { useUnavailableEveryWeekText } from '@/features/unavailable-every-week/hooks/unavailable-every-week-text/unavailable-every-week-text';
import { useRemoveUnavailableEveryWeek } from '../unavailable-every-week-mutations/unavailable-every-week-mutations';

type UnavailableEveryWeekRowProps = { venueId: string; entry: UnavailableEveryWeek };

export function UnavailableEveryWeekRow({ venueId, entry }: UnavailableEveryWeekRowProps) {
  const { t } = useTranslation();
  const { summaryOf } = useUnavailableEveryWeekText();
  const remove = useRemoveUnavailableEveryWeek(venueId, entry);
  const summary = summaryOf(entry);

  return (
    <li className="flex flex-wrap items-center justify-between gap-2 px-3 py-2">
      <span className="font-medium">{summary}</span>
      <Button
        variant="ghost"
        size="sm"
        aria-label={t('unavailableEveryWeek.removeLabel', { summary })}
        disabled={remove.isPending}
        onClick={() => remove.mutate()}
      >
        {t('unavailableEveryWeek.remove')}
      </Button>
    </li>
  );
}
