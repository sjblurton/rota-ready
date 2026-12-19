import type { UnavailableDate } from '@rota-ready/shared';
import { useTranslation } from 'react-i18next';
import { Button } from '@/shadcn/components/ui/button';
import { useUnavailableDateText } from '@/features/unavailable-dates/hooks/unavailable-date-text/unavailable-date-text';
import { useRemoveUnavailableDate } from '../unavailable-date-mutations/unavailable-date-mutations';

type UnavailableDateRowProps = {
  venueId: string;
  unavailableDate: UnavailableDate;
};

export function UnavailableDateRow({ venueId, unavailableDate }: UnavailableDateRowProps) {
  const { t } = useTranslation();
  const { datesOf } = useUnavailableDateText(venueId);
  const remove = useRemoveUnavailableDate(venueId, unavailableDate);
  const dates = datesOf(unavailableDate);

  return (
    <li className="flex flex-wrap items-center justify-between gap-2 px-3 py-2">
      <span className="flex min-w-0 flex-wrap items-baseline gap-x-2">
        <span className="font-medium">{dates}</span>
        {unavailableDate.note && <span className="break-words text-muted-foreground">{unavailableDate.note}</span>}
      </span>
      <Button
        variant="ghost"
        size="sm"
        aria-label={t('unavailableDates.removeLabel', { dates })}
        disabled={remove.isPending}
        onClick={() => remove.mutate()}
      >
        {t('unavailableDates.remove')}
      </Button>
    </li>
  );
}
